// The auction app's real export format through the HTTP API: preview → confirm, idempotent
// re-confirm, concurrent confirms, rollback on a failed write, null-safe updates, privacy, and a
// profile career that counts the previous season once.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Player, PlayerIdentity, Team, TeamIdentity } from '../../src/models/index.js';
import { applyAuctionImport } from '../../src/services/auctionImport.js';
import { getCategory } from '../../src/services/categories.js';
import { auth, bootServer } from './harness.js';
import { PRIVATE_MARKERS, mplExport } from '../fixtures/mplExport.js';

let ctx;
beforeAll(async () => { ctx = await bootServer(); });
afterAll(async () => { await ctx?.close(); });

const admin = () => auth(ctx.adminToken);
const body = (extra = {}) => ({ category: 'mens', ...mplExport(), ...extra });
const preview = async (b) => (await ctx.http.post('/api/admin/import/auction/preview').set(admin()).send(b).expect(200)).body;
const commitRaw = (b, hash) => ctx.http.post('/api/admin/import/auction/commit').set(admin()).send({ ...b, hash });
const byPid = (pid) => Player.findOne({ playerID: pid }).lean();

describe('MPL export import', () => {
  it('preview: valid, history shown separately, no private data in the response', async () => {
    const p = await preview(body());
    expect(p.ok).toBe(true);
    expect(p.counts).toEqual({ teams: { create: 2 }, players: { create: 8 } });
    const p1 = p.teams[0].players.find((x) => x.playerID === 1);
    expect(p1.history).toMatchObject({
      previousYear: { seasons: 1, matches: 6, runs: 120, wickets: 3, catches: 2, playerOfMatch: 1 },
      overallPrevious: { seasons: 4, matches: 25, runs: 410, wickets: 12, catches: 9, playerOfMatch: 3 },
      previousYearLabel: '2025', overallIncludesPreviousYear: true, format: 'mpl',
    });
    const out = JSON.stringify(p);
    for (const re of PRIVATE_MARKERS) expect(out).not.toMatch(re);
  });

  it('confirm: stores both blocks exactly as supplied, with the seasons they cover', async () => {
    const p = await preview(body());
    const res = await commitRaw(body(), p.hash).expect(200);
    expect(res.body.result.players).toEqual({ create: 8 });
    const p1 = await byPid(1);
    expect(p1.history.previousYear).toMatchObject({ seasons: 1, matches: 6, runs: 120, catches: 2, playerOfMatch: 1, meta: { label: '2025', season: 20 } });
    expect(p1.history.overallPrevious).toMatchObject({ seasons: 4, matches: 25, runs: 410, catches: 9, playerOfMatch: 3, meta: { includesPreviousYear: true, toSeason: 20 } });
    expect(p1.history.source).toBe('auction');
    expect(p1).toMatchObject({ jerseyNumber: 1, playingStyle: ['Right Arm Batting', 'Right Arm Balling'], playerType: 'Batsman', role: 'batter' });
    // nothing private in the database
    const all = JSON.stringify(await Player.find().lean());
    for (const re of PRIVATE_MARKERS) expect(all).not.toMatch(re);
    expect(all).not.toMatch(/playerPhone|dateOfBirth|bloodGroup|transactionId/);
  });

  it('public profile: separate rows; career = cumulative total, previous season counted once', async () => {
    const p1 = await byPid(1);
    const prof = (await ctx.http.get(`/api/players/${p1._id}`).expect(200)).body.player;
    const h = prof.history;
    expect(h.previousYear.totals.runs).toBe(120);
    expect(h.overallPrevious.label).toBe('All seasons to Season 20');
    expect(h.overallPrevious.totals.runs).toBe(410);
    expect(h.overallIncludesPreviousYear).toBe(true);
    // no matches this season yet: career is the cumulative total alone (not 410 + 120)
    expect(h.career.totals).toMatchObject({ seasons: 4, matches: 25, runs: 410, wickets: 12 });
    for (const re of PRIVATE_MARKERS) expect(JSON.stringify(prof)).not.toMatch(re);
  });

  it('re-confirming the same file is a no-op (no duplicates)', async () => {
    const p = await preview(body());
    expect(p.counts).toEqual({ teams: { unchanged: 2 }, players: { unchanged: 8 } });
    await commitRaw(body(), p.hash).expect(200);
    expect(await Player.countDocuments({ playerID: { $type: 'number' } })).toBe(8);
    expect(await Team.countDocuments()).toBe(2);
  });

  it('two confirms at the same time do not create duplicates', async () => {
    const b = body({ category: 'ladies' });
    const p = await preview(b);
    const [a, c] = await Promise.all([commitRaw(b, p.hash), commitRaw(b, p.hash)]);
    expect([a.status, c.status]).toEqual([200, 200]);
    const ladies = await getCategory('ladies');
    expect(await Player.countDocuments({ category: ladies._id })).toBe(8);
    expect(await Team.countDocuments({ category: ladies._id })).toBe(2);
  });

  it('a null / missing field in a later file never blanks a stored value', async () => {
    const ex = body();
    ex.players[0] = { ...ex.players[0], playerPhoto: null, playingStyle: [], tShirtNumber: null, playerPool: null };
    const p = await preview(ex);
    expect(p.ok).toBe(true);
    await commitRaw(ex, p.hash).expect(200);
    const p1 = await byPid(1);
    expect(p1.photoUrl).toBe('https://img.example.test/p1.jpg');
    expect(p1.playingStyle).toEqual(['Right Arm Batting', 'Right Arm Balling']);
    expect(p1.jerseyNumber).toBe(1);
    expect(p1.auction.playerPool).toBe(1);
  });

  it('a changed file after the preview is refused (hash)', async () => {
    const p = await preview(body());
    const changed = body();
    changed.players[1] = { ...changed.players[1], soldPoints: 1 };
    changed.teams[0].teamPlayers[1].soldPoints = 1;
    await commitRaw(changed, p.hash).expect(409);
  });

  it('a failed write is rolled back completely (no partial import)', async () => {
    const kids = await getCategory('kids');
    const before = { players: await Player.countDocuments(), teams: await Team.countDocuments(), pi: await PlayerIdentity.countDocuments(), ti: await TeamIdentity.countDocuments() };
    // Two new records with the same playerID: the second insert hits the unique index.
    const plan = {
      teams: [{ teamID: 1, name: 'KIDS ONE', action: 'create', id: null }],
      players: [
        { playerID: 5, name: 'KID A', teamID: 1, action: 'create', playingStyle: [], soldPoints: 0, playerPool: null, status: 'sold' },
        { playerID: 5, name: 'KID B', teamID: 1, action: 'create', playingStyle: [], soldPoints: 0, playerPool: null, status: 'sold' },
      ],
      counts: { teams: { create: 1 }, players: { create: 2 } },
    };
    await expect(applyAuctionImport(plan, kids)).rejects.toThrow();
    expect({ players: await Player.countDocuments(), teams: await Team.countDocuments(), pi: await PlayerIdentity.countDocuments(), ti: await TeamIdentity.countDocuments() }).toEqual(before);
  });

  it('a failed update restores the records it had already changed', async () => {
    const mens = await getCategory('mens');
    const p1 = await byPid(1);
    const p2 = await byPid(2);
    const plan = {
      teams: [{ teamID: 1, name: 'TEST TEAM 1', action: 'unchanged', id: String(p1.team) }],
      players: [
        { playerID: 1, name: 'RENAMED', teamID: 1, action: 'update', id: String(p1._id), playingStyle: [], soldPoints: 5, playerPool: 1, status: 'sold' },
        // playerID 2 is taken by another record → the update violates the unique index
        { playerID: 1, name: 'CLASH', teamID: 1, action: 'update', id: String(p2._id), playingStyle: [], soldPoints: 5, playerPool: 1, status: 'sold' },
      ],
      counts: { teams: {}, players: { update: 2 } },
    };
    await expect(applyAuctionImport(plan, mens)).rejects.toThrow();
    const after1 = await byPid(1);
    expect(after1.name).toBe(p1.name);
    expect(after1.auction.soldPoints).toBe(p1.auction.soldPoints);
    expect((await byPid(2)).name).toBe(p2.name);
  });
});
