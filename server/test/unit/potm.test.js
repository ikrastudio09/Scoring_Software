// Player of the Match for the result card: the winning team's highest match impact.
import { describe, expect, it } from 'vitest';
import { matchPotm } from '../../src/services/stats.js';

const row = (playerId, teamId, total, extra = {}) => ({
  playerId, teamId, impact: { total, reasons: [] }, batting: { runs: total, balls: 5, out: false }, bowling: null, fielding: { catches: 0, runOuts: 0, stumpings: 0 }, ...extra,
});
const rank = (rows) => [...rows].sort((a, b) => b.impact.total - a.impact.total || a.playerId.localeCompare(b.playerId));
const rt = (result, { status = 'COMPLETED', players } = {}) => ({
  state: { status, result },
  meta: {
    teams: { A: { name: 'Alpha', shortName: 'ALP' }, B: { name: 'Bravo', shortName: 'BRA' } },
    players: players || { a1: { name: 'A One', photoUrl: 'https://img.test/a1.jpg' }, a2: { name: 'A Two', photoUrl: null }, b1: { name: 'B One' }, b2: { name: 'B Two' } },
  },
});
const entry = (r, rankNo) => ({ rank: rankNo, playerId: r.playerId, name: undefined, team: r.teamId, impact: r.impact });
const potm = (result, rows, opts) => matchPotm(rt(result, opts), rank(rows), (r, i) => ({ ...entry(r, i), name: rt(result, opts).meta.players[r.playerId]?.name }));
const win = (winner) => ({ type: 'win', winner, loser: winner === 'A' ? 'B' : 'A' });

describe('Player of the Match (result card)', () => {
  it('is the winning team’s highest impact, even when a loser tops the MVP list', () => {
    const p = potm(win('A'), [row('b1', 'B', 90), row('a1', 'A', 60), row('a2', 'A', 40)]);
    expect(p).toMatchObject({ available: true, playerId: 'a1', team: 'A', mvpRank: 2, photoUrl: 'https://img.test/a1.jpg', name: 'A One' });
  });

  it('equals the MVP #1 when that player is on the winning team', () => {
    expect(potm(win('B'), [row('b1', 'B', 90), row('a1', 'A', 60)])).toMatchObject({ playerId: 'b1', mvpRank: 1 });
  });

  it('a tie on impact is broken exactly like the MVP list (player id), so it is deterministic', () => {
    const rows = [row('a2', 'A', 50), row('a1', 'A', 50), row('b1', 'B', 10)];
    expect(potm(win('A'), rows).playerId).toBe('a1');
    expect(potm(win('A'), [...rows].reverse()).playerId).toBe('a1');
  });

  it('a missing photo is null (the card shows initials)', () => {
    expect(potm(win('A'), [row('a2', 'A', 70), row('a1', 'A', 20)]).photoUrl).toBeNull();
  });

  it.each([
    ['tie', { type: 'tie', winner: null }],
    ['no_result', { type: 'no_result', winner: null }],
    ['abandoned', { type: 'abandoned', winner: null }],
    ['walkover', { type: 'walkover', winner: 'A' }],
  ])('unavailable for %s', (reason, result) => {
    expect(potm(result, [row('a1', 'A', 60)])).toMatchObject({ available: false, reason });
  });

  it('unavailable while the match is in progress', () => {
    expect(potm(null, [row('a1', 'A', 60)], { status: 'IN_PROGRESS' })).toMatchObject({ available: false, reason: 'in_progress' });
  });

  it('unavailable when no winning-team player batted, bowled or took a dismissal', () => {
    const idle = { batting: null, bowling: null, fielding: { catches: 0, runOuts: 0, stumpings: 0 } };
    const p = potm(win('A'), [row('b1', 'B', 30), row('a1', 'A', 0, idle), row('a2', 'A', 0, idle)]);
    expect(p).toMatchObject({ available: false, reason: 'no_contributor' });
  });

  it('a fielding-only contribution counts', () => {
    const fielder = { batting: null, bowling: null, fielding: { catches: 2, runOuts: 0, stumpings: 0 } };
    expect(potm(win('A'), [row('b1', 'B', 30), row('a1', 'A', 16, fielder)])).toMatchObject({ available: true, playerId: 'a1' });
  });

  it('unavailable when the player record is missing', () => {
    expect(potm(win('A'), [row('a9', 'A', 60)])).toMatchObject({ available: false, reason: 'player_missing' });
  });
});
