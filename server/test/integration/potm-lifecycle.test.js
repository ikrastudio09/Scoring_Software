// Result-card Player of the Match on a real match, and the statistics lifecycle: confirm, confirm
// again, reopen, re-confirm and full rebuilds never count a match twice or touch imported history.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Player, PlayerMatchStat } from '../../src/models/index.js';
import { rebuildAllStats, rebuildMatchStats } from '../../src/services/stats.js';
import { auth, bootServer, scorer, seedMatch, sleep } from './harness.js';

let ctx;
let m;
beforeAll(async () => {
  ctx = await bootServer();
  m = await seedMatch(ctx, { overs: 1, maxOversPerBowler: 1 });
  // Team A bats: two quick wickets for B's opening bowler, then 16 runs. B is all out of time on 0.
  const s = scorer(ctx, m.id);
  await s.start(m.A.players[0], m.A.players[1], m.B.players[0]);
  await s.ball(0, { wicket: { type: 'bowled' } });
  await s.batter(m.A.players[2]);
  await s.ball(0, { wicket: { type: 'bowled' } });
  await s.batter(m.A.players[3]);
  for (const r of [6, 6, 4, 0]) await s.ball(r, r ? { boundary: true } : {});
  await s.start(m.B.players[0], m.B.players[1], m.A.players[10]);
  for (let i = 0; i < 6; i++) await s.ball(0);
});
afterAll(async () => { await ctx?.close(); });

const admin = () => auth(ctx.adminToken);
const mvpOf = async () => (await ctx.http.get(`/api/matches/${m.id}/mvp`).expect(200)).body;
const rowsOf = () => PlayerMatchStat.countDocuments({ match: m.id });
const careerRuns = async (playerId) => (await ctx.http.get(`/api/players/${playerId}`).expect(200)).body.player;

describe('Player of the Match on the result card', () => {
  it('is the winning team’s top impact; the MVP list itself is unchanged', async () => {
    const mvp = await mvpOf();
    expect(mvp.final).toBe(true);
    expect(mvp.players).toHaveLength(5);
    expect(mvp.players.map((p) => p.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(mvp.potm.available).toBe(true);
    expect(mvp.potm.team).toBe(m.A.id);
    // the first player of team A in the full MVP order
    const firstA = mvp.players.find((p) => p.team === m.A.id);
    if (firstA) expect(mvp.potm.playerId).toBe(firstA.playerId);
    expect(mvp.potm).toHaveProperty('photoUrl');
    expect(mvp.potm.impact.total).toBeGreaterThan(0);
    // the scorer's confirmation is pre-filled with the same player
    const sugg = (await ctx.http.get(`/api/matches/${m.id}/player-of-match-suggestion`).set(auth(ctx.scorerToken)).expect(200)).body.suggestion;
    expect(sugg.playerId).toBe(mvp.potm.playerId);
  });
});

describe('statistics lifecycle', () => {
  it('confirm builds one row per player; a second confirm is refused and changes nothing', async () => {
    const before = await Player.findById(m.A.players[3]).lean();
    await ctx.http.post(`/api/matches/${m.id}/confirm-result`).set(auth(ctx.scorerToken)).send({ playerOfMatch: m.A.players[3] }).expect(200);
    await sleep(300);
    expect(await rowsOf()).toBe(22);
    await ctx.http.post(`/api/matches/${m.id}/confirm-result`).set(auth(ctx.scorerToken)).send({ playerOfMatch: m.A.players[3] }).expect(409);
    await sleep(200);
    expect(await rowsOf()).toBe(22);
    const prof = await careerRuns(m.A.players[3]);
    expect(prof.career).toMatchObject({ matches: 1, playerOfMatch: 1 });
    expect(prof.career.batting.runs).toBe(16);
    // imported history is never touched by scoring
    expect((await Player.findById(m.A.players[3]).lean()).history).toEqual(before.history);
  });

  it('reopen removes the rows; re-confirm rebuilds them once', async () => {
    await ctx.http.post(`/api/matches/${m.id}/reopen`).set(admin()).send({ reason: 'correction' }).expect(200);
    await sleep(300);
    expect(await rowsOf()).toBe(0);
    expect((await careerRuns(m.A.players[3])).career?.matches ?? 0).toBe(0);
    await ctx.http.post(`/api/matches/${m.id}/confirm-result`).set(auth(ctx.scorerToken)).send({ playerOfMatch: m.A.players[3] }).expect(200);
    await sleep(300);
    expect(await rowsOf()).toBe(22);
    const prof = await careerRuns(m.A.players[3]);
    expect(prof.career).toMatchObject({ matches: 1, playerOfMatch: 1 });
    expect(prof.career.batting.runs).toBe(16);
  });

  it('concurrent and repeated rebuilds are idempotent', async () => {
    await Promise.all([rebuildMatchStats(m.id), rebuildMatchStats(m.id), rebuildMatchStats(m.id)]);
    expect(await rowsOf()).toBe(22);
    await rebuildAllStats();
    await rebuildAllStats();
    expect(await rowsOf()).toBe(22);
    const prof = await careerRuns(m.A.players[3]);
    expect(prof.career.matches).toBe(1);
    expect(prof.career.batting.runs).toBe(16);
  });

  it('a reopen racing a rebuild never leaves rows for an unconfirmed match', async () => {
    const reopen = ctx.http.post(`/api/matches/${m.id}/reopen`).set(admin()).send({ reason: 'race' });
    const rebuild = rebuildMatchStats(m.id);
    await Promise.all([reopen.expect(200), rebuild]);
    await sleep(300);
    expect(await rowsOf()).toBe(0);
  });
});
