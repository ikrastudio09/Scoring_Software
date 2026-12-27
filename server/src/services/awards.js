// Tournament champions and individual awards, per category (Men's / Ladies / Kids).
//
// The administrator selects every recipient; this service only stores, validates and publishes
// the selection. Statistics are attached for display (admin decision aid, showcase highlight) and
// are never used to choose a recipient.
//
// Rules:
// - each category has its own record; teams and players must belong to that category;
// - Rising Star (and any award limited by `categories` in shared/awards.js) only where it applies;
// - winner and runner-up must be different teams;
// - drafts may be incomplete; publishing needs every applicable award AND a concluded tournament:
//   the category's final(s) completed or abandoned with the result confirmed (the existing match
//   lifecycle — the last league match is not the end of the tournament);
// - public reads only ever see the published snapshot.
import mongoose from 'mongoose';
import { AWARDS_EVENT, MATCH_STATUS, awardsFor } from '@cricket/shared';
import { CategoryAwards, Match, Player, Team } from '../models/index.js';
import { getMvpTable } from './stats.js';
import { getTournament } from './tournament.js';
import { publicCategory } from './categories.js';
import { audit } from './audit.js';
import { publishTournament } from '../realtime/hub.js';
import { KeyedMutex } from '../utils/async.js';
import { AppError, badRequest, conflict } from '../utils/errors.js';

const lock = new KeyedMutex();
const actor = (user) => (user ? { id: String(user.id), username: user.username } : { username: 'system' });
const idOf = (v) => (v ? String(v) : null);

export const AWARD_ERRORS = Object.freeze({
  INCOMPLETE: 'AWARDS_INCOMPLETE',
  NOT_CONCLUDED: 'TOURNAMENT_NOT_CONCLUDED',
  NOT_PUBLISHED: 'AWARDS_NOT_PUBLISHED',
});

const teamOut = (t) => (t ? { id: String(t._id), name: t.name, shortName: t.shortName, color: t.color || null, logoUrl: t.logoUrl || null } : null);

/** The selection restricted to the awards of this category, as plain id strings (null = not chosen). */
function normalise(selection, categoryKey) {
  const out = {};
  for (const a of awardsFor(categoryKey)) out[a.key] = idOf(selection?.[a.key]);
  return out;
}

const missingOf = (sel, categoryKey) => awardsFor(categoryKey).filter((a) => !sel[a.key]).map((a) => a.key);
const sameSelection = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Has the category's tournament concluded? Yes once it has at least one `final`-stage match and
 * every final is COMPLETED or ABANDONED with its result confirmed.
 */
export async function categoryCompletion(category) {
  const finals = await Match.find({ category: category._id, stage: 'final' })
    .populate('teamA teamB result.winner result.loser', 'name shortName color logoUrl').sort({ number: 1 }).lean();
  const done = (m) => [MATCH_STATUS.COMPLETED, MATCH_STATUS.ABANDONED].includes(m.status) && Boolean(m.result?.confirmed);
  return {
    hasFinal: finals.length > 0,
    concluded: finals.length > 0 && finals.every(done),
    finals: finals.map((m) => ({
      id: String(m._id), number: m.number, status: m.status, confirmed: Boolean(m.result?.confirmed),
      teamA: teamOut(m.teamA), teamB: teamOut(m.teamB),
      winner: teamOut(m.result?.winner), loser: teamOut(m.result?.loser), resultText: m.result?.text || null,
    })),
  };
}

/** Throws unless every chosen team / player exists and belongs to this category. */
async function assertSelection(sel, category) {
  const key = category.key;
  if (sel.winner && sel.runnerUp && sel.winner === sel.runnerUp) {
    throw badRequest('Winner and runner-up must be different teams', { fields: ['winner', 'runnerUp'] });
  }
  const types = Object.fromEntries(awardsFor(key).map((a) => [a.key, a.type]));
  const teamIds = [...new Set(Object.entries(sel).filter(([k, v]) => v && types[k] === 'team').map(([, v]) => v))];
  const playerIds = [...new Set(Object.entries(sel).filter(([k, v]) => v && types[k] === 'player').map(([, v]) => v))];
  const [teams, players] = await Promise.all([
    teamIds.length ? Team.find({ _id: { $in: teamIds }, category: category._id }, '_id').lean() : [],
    playerIds.length ? Player.find({ _id: { $in: playerIds }, category: category._id }, '_id').lean() : [],
  ]);
  const found = new Set([...teams, ...players].map((d) => String(d._id)));
  const wrong = Object.entries(sel).filter(([, v]) => v && !found.has(v)).map(([k]) => k);
  if (wrong.length) {
    throw badRequest(`Recipient does not belong to ${category.name}: ${wrong.join(', ')}`, { fields: wrong });
  }
}

/** Record → the shape both admin and public views build on (ids resolved to live records). */
async function resolve(sel, category, { withStats = true } = {}) {
  const defs = awardsFor(category.key);
  const teamIds = defs.filter((a) => a.type === 'team' && sel[a.key]).map((a) => sel[a.key]);
  const playerIds = defs.filter((a) => a.type === 'player' && sel[a.key]).map((a) => sel[a.key]);
  const [teams, players, mvp] = await Promise.all([
    Team.find({ _id: { $in: teamIds }, category: category._id }, 'name shortName color logoUrl').lean(),
    Player.find({ _id: { $in: playerIds }, category: category._id }, 'name photoUrl team').populate('team', 'name shortName color logoUrl').lean(),
    withStats ? getMvpTable(category).catch(() => null) : null,
  ]);
  const teamById = new Map(teams.map((t) => [String(t._id), t]));
  const playerById = new Map(players.map((p) => [String(p._id), p]));
  const statsById = new Map((mvp?.players || []).map((r) => [r.playerId, r]));
  return defs.map((a) => {
    const id = sel[a.key];
    const base = { key: a.key, type: a.type, title: a.title, label: a.label, highlight: a.highlight || null };
    if (a.type === 'team') return { ...base, team: id ? teamOut(teamById.get(id)) : null };
    const p = id ? playerById.get(id) : null;
    const s = p ? statsById.get(id) : null;
    return {
      ...base,
      player: p ? { id: String(p._id), name: p.name, photoUrl: p.photoUrl || null } : null,
      team: p ? teamOut(p.team) : null,
      stats: s ? {
        matches: s.matches, runs: s.runs, strikeRate: s.strikeRate, wickets: s.wickets, economy: s.economy,
        playerOfMatch: s.playerOfMatch, mvpAwards: s.mvpAwards, impact: s.impact?.total ?? null,
      } : null,
    };
  });
}

/** Admin view: draft, published snapshot, status, completion and what is still missing. */
export async function getAdminAwards(category) {
  const [doc, completion] = await Promise.all([CategoryAwards.findOne({ category: category._id }).lean(), categoryCompletion(category)]);
  const draft = normalise(doc?.draft, category.key);
  const published = doc?.published ? normalise(doc.published, category.key) : null;
  return {
    category: publicCategory(category),
    definitions: awardsFor(category.key),
    draft,
    draftAwards: await resolve(draft, category),
    published,
    status: doc?.status || 'draft',
    selectionStatus: missingOf(draft, category.key).length ? 'incomplete' : 'complete',
    missing: missingOf(draft, category.key),
    hasUnpublishedChanges: Boolean(published) && !sameSelection(draft, published),
    completion,
    createdBy: doc?.createdBy || null,
    updatedBy: doc?.updatedBy || null,
    updatedAt: doc?.updatedAt || null,
    publishedBy: doc?.publishedBy || null,
    publishedAt: doc?.publishedAt || null,
    unpublishedBy: doc?.unpublishedBy || null,
    unpublishedAt: doc?.unpublishedAt || null,
  };
}

/** Admin decision aid: every team and player of the category with this season's numbers. */
export async function getAwardCandidates(category) {
  const [teams, players, mvp] = await Promise.all([
    Team.find({ category: category._id }, 'name shortName color logoUrl').sort({ name: 1 }).lean(),
    Player.find({ category: category._id }, 'name photoUrl team active').populate('team', 'name shortName color logoUrl').sort({ name: 1 }).lean(),
    getMvpTable(category).catch(() => null),
  ]);
  const stats = new Map((mvp?.players || []).map((r) => [r.playerId, r]));
  return {
    teams: teams.map(teamOut),
    players: players.map((p) => {
      const s = stats.get(String(p._id));
      return {
        id: String(p._id), name: p.name, photoUrl: p.photoUrl || null, active: p.active !== false, team: teamOut(p.team),
        stats: s ? {
          matches: s.matches, runs: s.runs, strikeRate: s.strikeRate, wickets: s.wickets, economy: s.economy,
          playerOfMatch: s.playerOfMatch, mvpAwards: s.mvpAwards, impact: s.impact?.total ?? null,
        } : null,
      };
    }),
  };
}

/** Save the draft (whole selection; omitted awards = not chosen). Never changes what is public. */
export function saveAwardsDraft(category, selections, user) {
  return lock.run(String(category._id), async () => {
    const allowed = new Set(awardsFor(category.key).map((a) => a.key));
    const extra = Object.keys(selections || {}).filter((k) => !allowed.has(k) && selections[k]);
    if (extra.length) throw badRequest(`Not an award of ${category.name}: ${extra.join(', ')}`, { fields: extra });
    const sel = normalise(selections, category.key);
    await assertSelection(sel, category);
    const tournament = await getTournament();
    const draft = Object.fromEntries(Object.entries(sel).map(([k, v]) => [k, v ? new mongoose.Types.ObjectId(v) : null]));
    await CategoryAwards.updateOne(
      { category: category._id },
      {
        $set: { draft, selectionStatus: missingOf(sel, category.key).length ? 'incomplete' : 'complete', updatedBy: actor(user), tournament: tournament?._id },
        $setOnInsert: { createdBy: actor(user), status: 'draft' },
      },
      { upsert: true },
    );
    await audit(user, 'awards.draft', 'category', category._id, { category: category.key, selection: sel });
    return getAdminAwards(category);
  });
}

/** Publish the saved draft: complete, valid and only after the category's tournament has concluded. */
export function publishAwards(category, user) {
  return lock.run(String(category._id), async () => {
    const doc = await CategoryAwards.findOne({ category: category._id }).lean();
    const sel = normalise(doc?.draft, category.key);
    const missing = missingOf(sel, category.key);
    if (missing.length) throw conflict(`Select every award before publishing (missing: ${missing.join(', ')})`, AWARD_ERRORS.INCOMPLETE, { missing });
    const completion = await categoryCompletion(category);
    if (!completion.concluded) {
      throw conflict(
        completion.hasFinal ? `The ${category.name} final is not completed and confirmed yet` : `${category.name} has no final scheduled yet`,
        AWARD_ERRORS.NOT_CONCLUDED,
      );
    }
    await assertSelection(sel, category); // records may have changed since the draft was saved
    const now = new Date();
    await CategoryAwards.updateOne({ category: category._id }, {
      $set: { published: doc.draft, status: 'published', publishedBy: actor(user), publishedAt: now, selectionStatus: 'complete' },
    });
    await audit(user, 'awards.publish', 'category', category._id, { category: category.key, selection: sel, republish: Boolean(doc.published) });
    publishTournament(AWARDS_EVENT, { category: category.key, published: true });
    return getAdminAwards(category);
  });
}

/** Withdraw the showcase (the draft is kept for correction). */
export function unpublishAwards(category, user) {
  return lock.run(String(category._id), async () => {
    const doc = await CategoryAwards.findOne({ category: category._id }, 'published').lean();
    if (!doc?.published) throw new AppError(409, AWARD_ERRORS.NOT_PUBLISHED, `${category.name} awards are not published`);
    await CategoryAwards.updateOne({ category: category._id }, {
      $set: { published: null, status: 'draft', unpublishedBy: actor(user), unpublishedAt: new Date() },
    });
    await audit(user, 'awards.unpublish', 'category', category._id, { category: category.key });
    publishTournament(AWARDS_EVENT, { category: category.key, published: false });
    return getAdminAwards(category);
  });
}

/** Public view: the published snapshot of this category only — never the draft. */
export async function getPublicAwards(category) {
  const doc = await CategoryAwards.findOne({ category: category._id }, 'published publishedAt').lean();
  if (!doc?.published) return { category: publicCategory(category), published: false };
  const sel = normalise(doc.published, category.key);
  return {
    category: publicCategory(category),
    published: true,
    publishedAt: doc.publishedAt,
    season: category.season,
    awards: await resolve(sel, category),
  };
}
