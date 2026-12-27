// Tournament awards & champions: category-aware configuration, validation, draft privacy, the
// publication gate (final completed and confirmed), independent publication per category,
// corrections, unpublishing and the live AWARDS_UPDATED event. Recipients are always set by the
// test (the administrator) — nothing is chosen automatically.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AWARDS_EVENT } from '@cricket/shared';
import { AuditLog, CategoryAwards } from '../../src/models/index.js';
import { auth, bootServer, scorer, seedMatch, socketClient } from './harness.js';

let ctx;
let men;
let ladies;
let kids;
beforeAll(async () => {
  ctx = await bootServer();
  men = await seedMatch(ctx, { category: 'mens', overs: 1 });
  ladies = await seedMatch(ctx, { category: 'ladies', overs: 1 });
  kids = await seedMatch(ctx, { category: 'kids', overs: 1 });
});
afterAll(async () => { await ctx?.close(); });

const admin = () => auth(ctx.adminToken);
const getAdmin = async (cat) => (await ctx.http.get(`/api/admin/awards?category=${cat}`).set(admin()).expect(200)).body;
const getPublic = async (cat) => (await ctx.http.get(`/api/awards?category=${cat}`).expect(200)).body;
const save = (cat, selections, status = 200) => ctx.http.put(`/api/admin/awards?category=${cat}`).set(admin()).send({ selections }).expect(status);
const publish = (cat, status = 200) => ctx.http.post(`/api/admin/awards/publish?category=${cat}`).set(admin()).expect(status);
const unpublish = (cat, status = 200) => ctx.http.post(`/api/admin/awards/unpublish?category=${cat}`).set(admin()).expect(status);

const menFull = () => ({
  winner: men.A.id, runnerUp: men.B.id,
  manOfTheSeries: men.A.players[0], bestBatsman: men.A.players[1], bestBowler: men.B.players[0], risingStar: men.B.players[1],
});
const otherFull = (s) => ({ winner: s.A.id, runnerUp: s.B.id, manOfTheSeries: s.A.players[0], bestBatsman: s.A.players[1], bestBowler: s.B.players[0] });

/** Create, play (1 over each) and confirm a final between A and B — A wins. */
async function playFinal(s, cat) {
  const final = (await ctx.http.post('/api/matches').set(admin())
    .send({ category: cat, stage: 'final', teamA: s.A.id, teamB: s.B.id, venue: 'Main Ground', scheduledAt: new Date().toISOString() }).expect(201)).body.match;
  await ctx.http.post(`/api/matches/${final.id}/setup`).set(admin())
    .send({ toss: { winner: s.A.id, decision: 'bat' }, playingXI: { teamA: s.A.players, teamB: s.B.players } }).expect(200);
  return final;
}
async function scoreFinal(s, final) {
  const sc = scorer(ctx, final.id);
  await sc.start(s.A.players[0], s.A.players[1], s.B.players[0]);
  for (let i = 0; i < 6; i++) await sc.ball(1);
  await sc.start(s.B.players[0], s.B.players[1], s.A.players[10]);
  for (let i = 0; i < 6; i++) await sc.ball(0);
  await ctx.http.post(`/api/matches/${final.id}/confirm-result`).set(auth(ctx.scorerToken)).send({ playerOfMatch: s.A.players[0] }).expect(200);
}

describe('category configuration', () => {
  it("Men's has all six awards; Ladies and Kids five, without Rising Star", async () => {
    expect((await getAdmin('mens')).definitions.map((a) => a.key)).toEqual(['winner', 'runnerUp', 'manOfTheSeries', 'bestBatsman', 'bestBowler', 'risingStar']);
    for (const cat of ['ladies', 'kids']) {
      const keys = (await getAdmin(cat)).definitions.map((a) => a.key);
      expect(keys).toEqual(['winner', 'runnerUp', 'manOfTheSeries', 'bestBatsman', 'bestBowler']);
    }
  });

  it('admin endpoints need an admin; the public endpoint shows nothing before publication', async () => {
    await ctx.http.get('/api/admin/awards?category=mens').expect(401);
    await ctx.http.get('/api/admin/awards?category=mens').set(auth(ctx.scorerToken)).expect(403);
    await ctx.http.put('/api/admin/awards?category=mens').set(auth(ctx.scorerToken)).send({ selections: {} }).expect(403);
    await ctx.http.post('/api/admin/awards/publish?category=mens').set(auth(ctx.scorerToken)).expect(403);
    expect(await getPublic('mens')).toMatchObject({ published: false });
  });
});

describe('validation', () => {
  it('a draft may be incomplete', async () => {
    const out = (await save('mens', { winner: men.A.id })).body;
    expect(out.selectionStatus).toBe('incomplete');
    expect(out.missing).toEqual(['runnerUp', 'manOfTheSeries', 'bestBatsman', 'bestBowler', 'risingStar']);
    expect(out.status).toBe('draft');
  });

  it('winner and runner-up must be different teams', async () => {
    const res = await save('mens', { winner: men.A.id, runnerUp: men.A.id }, 400);
    expect(res.body.error.message).toMatch(/different teams/);
  });

  it('recipients must belong to the category (no cross-category teams or players)', async () => {
    await save('mens', { winner: ladies.A.id }, 400);
    await save('mens', { bestBatsman: ladies.A.players[0] }, 400);
    await save('ladies', { bestBowler: men.B.players[0] }, 400);
    await save('kids', { runnerUp: men.B.id }, 400);
    // a team id where a player is expected (and vice versa) is rejected too
    await save('mens', { bestBatsman: men.A.id }, 400);
    await save('mens', { winner: men.A.players[0] }, 400);
  });

  it('Rising Star only exists in the Men’s category', async () => {
    const res = await save('ladies', { risingStar: ladies.A.players[0] }, 400);
    expect(res.body.error.message).toMatch(/Not an award of/);
    await save('kids', { risingStar: kids.A.players[0] }, 400);
    await save('mens', { risingStar: men.A.players[5] });
  });

  it('ids must be valid', async () => {
    await save('mens', { winner: 'not-an-id' }, 400);
    await save('mens', { nonsense: men.A.id }, 400);
  });
});

describe('publication', () => {
  it('a complete draft stays private', async () => {
    const out = (await save('mens', menFull())).body;
    expect(out.selectionStatus).toBe('complete');
    const pub = await getPublic('mens');
    expect(pub.published).toBe(false);
    const raw = JSON.stringify(pub);
    for (const id of Object.values(menFull())) expect(raw).not.toContain(id);
  });

  it('incomplete awards cannot be published', async () => {
    await save('ladies', { winner: ladies.A.id });
    const res = await publish('ladies', 409);
    expect(res.body.error.code).toBe('AWARDS_INCOMPLETE');
  });

  it('cannot publish before the final is completed and confirmed', async () => {
    let res = await publish('mens', 409);
    expect(res.body.error.code).toBe('TOURNAMENT_NOT_CONCLUDED');
    expect(res.body.error.message).toMatch(/no final/);
    const final = await playFinal(men, 'mens');
    res = await publish('mens', 409); // scheduled, not played
    expect(res.body.error.code).toBe('TOURNAMENT_NOT_CONCLUDED');
    expect((await getAdmin('mens')).completion).toMatchObject({ hasFinal: true, concluded: false });
    await scoreFinal(men, final);
    const c = (await getAdmin('mens')).completion;
    expect(c).toMatchObject({ hasFinal: true, concluded: true });
    expect(c.finals[0].winner.id).toBe(men.A.id);
  });

  it('publishing shows the Men’s awards publicly, emits AWARDS_UPDATED, and leaves other categories alone', async () => {
    const sock = socketClient(ctx, { channel: 'tournament' });
    await sock.connected();
    await sock.subscribe();
    const out = (await publish('mens')).body;
    expect(out).toMatchObject({ status: 'published', hasUnpublishedChanges: false });
    expect(out.publishedBy.username).toBe('admin');
    const ev = await sock.waitFor((e) => e.type === AWARDS_EVENT);
    expect(ev).toMatchObject({ category: 'mens', published: true });
    sock.close();

    const pub = await getPublic('mens');
    expect(pub.published).toBe(true);
    expect(pub.awards.map((a) => a.key)).toEqual(['winner', 'runnerUp', 'manOfTheSeries', 'bestBatsman', 'bestBowler', 'risingStar']);
    const by = Object.fromEntries(pub.awards.map((a) => [a.key, a]));
    expect(by.winner.team.id).toBe(men.A.id);
    expect(by.runnerUp.team.id).toBe(men.B.id);
    expect(by.bestBatsman.player.id).toBe(men.A.players[1]);
    expect(by.bestBatsman.team.id).toBe(men.A.id);
    expect(by.bestBatsman.stats).toMatchObject({ matches: 1 });
    expect(by.manOfTheSeries.stats.playerOfMatch).toBe(1);
    expect(pub).not.toHaveProperty('draft');

    expect(await getPublic('ladies')).toMatchObject({ published: false });
    expect(await getPublic('kids')).toMatchObject({ published: false });
    expect(await AuditLog.countDocuments({ action: 'awards.publish' })).toBe(1);
  });

  it('a correction stays private until it is published again', async () => {
    await save('mens', { ...menFull(), bestBatsman: men.A.players[2] });
    const a = await getAdmin('mens');
    expect(a).toMatchObject({ status: 'published', hasUnpublishedChanges: true });
    let pub = await getPublic('mens');
    expect(pub.awards.find((x) => x.key === 'bestBatsman').player.id).toBe(men.A.players[1]);
    await publish('mens');
    pub = await getPublic('mens');
    expect(pub.awards.find((x) => x.key === 'bestBatsman').player.id).toBe(men.A.players[2]);
    expect((await getAdmin('mens')).hasUnpublishedChanges).toBe(false);
  });

  it('Ladies publish independently (five awards, no Rising Star); Kids stay unpublished', async () => {
    await save('ladies', otherFull(ladies));
    await scoreFinal(ladies, await playFinal(ladies, 'ladies'));
    await publish('ladies');
    const pub = await getPublic('ladies');
    expect(pub.awards.map((a) => a.key)).not.toContain('risingStar');
    expect(pub.awards).toHaveLength(5);
    expect(pub.awards[0].team.id).toBe(ladies.A.id);
    expect(await getPublic('kids')).toMatchObject({ published: false });
    // Men's is unchanged by the Ladies publication
    expect((await getPublic('mens')).awards[0].team.id).toBe(men.A.id);
  });

  it('unpublishing hides the showcase and keeps the draft for correction', async () => {
    const sock = socketClient(ctx, { channel: 'tournament' });
    await sock.connected();
    await sock.subscribe();
    const out = (await unpublish('mens')).body;
    expect(out).toMatchObject({ status: 'draft', published: null, selectionStatus: 'complete' });
    expect(out.draft.winner).toBe(men.A.id);
    expect(await sock.waitFor((e) => e.type === AWARDS_EVENT && e.published === false)).toMatchObject({ category: 'mens' });
    sock.close();
    expect(await getPublic('mens')).toMatchObject({ published: false });
    expect((await getPublic('ladies')).published).toBe(true);
    const res = await unpublish('mens', 409);
    expect(res.body.error.code).toBe('AWARDS_NOT_PUBLISHED');
  });

  it('stores ids and audit metadata only (one record per category)', async () => {
    // Men's and Ladies only: every Kids save above was rejected, and a rejected save creates nothing.
    const docs = await CategoryAwards.find().lean();
    expect(docs).toHaveLength(2);
    const m = docs.find((d) => String(d.draft.winner) === men.A.id);
    expect(m).toMatchObject({ status: 'draft', selectionStatus: 'complete' });
    expect(m.createdBy.username).toBe('admin');
    expect(m.publishedBy.username).toBe('admin');
    expect(m.unpublishedBy.username).toBe('admin');
    expect(m.tournament).toBeTruthy();
  });
});
