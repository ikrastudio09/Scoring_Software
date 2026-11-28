// The auction app's real export format (MPL_2026.players.json / MPL_2026.teams.json): mapping,
// privacy, and the two separate history aggregates (previousPerformance list vs allSeasonsData).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readHistory, validateAuctionImport } from '../../src/services/auctionImport.js';
import { resolveCareer } from '../../src/services/history.js';
import { PRIVATE_MARKERS, mplExport, mplPlayer, mplTeam } from '../fixtures/mplExport.js';

const OPTS = { previousYear: 2025 };
const codes = (list) => list.map((x) => x.code);
const byId = (r, id) => r.data.players.find((p) => p.playerID === id);
const flagCodes = (p) => codes(p.history?.flags || []);

describe('MPL export: structure and mapping', () => {
  const r = validateAuctionImport(mplExport(), OPTS);

  it('validates the export as-is (Extended JSON ids, nested teamPlayers, soldToTeamID)', () => {
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.data.teams).toEqual([
      { teamID: 1, name: 'TEST TEAM 1', players: [1, 2, 3, 4] },
      { teamID: 2, name: 'TEST TEAM 2', players: [5, 6, 7, 8] },
    ]);
    expect(r.data.players.map((p) => [p.playerID, p.teamID, p.status])).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((id) => [id, id <= 4 ? 1 : 2, 'sold']));
  });

  it('maps playing style, player type, photo, pool, auction value and shirt number', () => {
    expect(byId(r, 1)).toMatchObject({
      playingStyle: ['Right Arm Batting', 'Right Arm Balling'], playerType: 'Batsman', photoUrl: 'https://img.example.test/p1.jpg',
      playerPool: 1, soldPoints: 2010, jerseyNumber: 1, previousSeason: { team: 'OLD TEAM 1', points: 1001 },
    });
    expect(byId(r, 2)).toMatchObject({ playingStyle: ['Left Arm Batting'], playerType: 'Bowler', playerPool: 0 });
  });

  it('never carries phone numbers or other registration data into the snapshot', () => {
    const out = JSON.stringify(r.data);
    for (const re of PRIVATE_MARKERS) expect(out).not.toMatch(re);
    expect(out).not.toMatch(/playerPhone|dateOfBirth|bloodGroup|playerAddress|fatherName|motherName|transactionId|paymentScreenshot|public_id|pairingCode/);
    const msg = r.info.find((i) => i.code === 'PRIVATE_DATA_DROPPED').message;
    expect(msg).toMatch(/phone numbers \(8\)/);
    expect(msg).toMatch(/dates of birth \(8\)/);
    expect(msg).toMatch(/payment details \(8\)/);
  });

  it('a null previousPoints keeps no points and does not invent a previous team', () => {
    expect(byId(r, 6).previousSeason).toBeNull();
  });

  it('prefers auctionStatus over the registration status and reports a conflict', () => {
    const ex = mplExport();
    ex.players[7] = { ...ex.players[7], status: 'unsold' };
    const r2 = validateAuctionImport(ex, OPTS);
    expect(byId(r2, 8).status).toBe('sold');
    expect(codes(r2.warnings)).toContain('PLAYER_STATUS_CONFLICT');
  });

  it('reports a team reference to a missing player', () => {
    const ex = mplExport();
    ex.teams[0].teamPlayers.push({ playerID: 99, playerName: 'NOBODY' });
    const r2 = validateAuctionImport(ex, OPTS);
    expect(r2.ok).toBe(false);
    expect(r2.errors.find((e) => e.code === 'TEAM_PLAYER_UNKNOWN').message).toMatch(/player 99/);
  });

  it('a player whose soldToTeamID disagrees with the team list is an error, not a silent move', () => {
    const ex = mplExport();
    ex.players[0] = { ...ex.players[0], soldToTeamID: 2 };
    const r2 = validateAuctionImport(ex, OPTS);
    expect(codes(r2.errors)).toContain('PLAYER_MULTIPLE_TEAMS');
  });
});

describe('MPL export: previous performance', () => {
  const r = validateAuctionImport(mplExport(), OPTS);

  it('previousPerformance 2025 → previous-season block (fielding → catches, mom → MOM)', () => {
    const h = byId(r, 1).history;
    expect(h.previousYear).toEqual({ seasons: 1, matches: 6, runs: 120, wickets: 3, catches: 2, playerOfMatch: 1, meta: { label: '2025' } });
  });

  it('allSeasonsData → all-seasons block exactly as supplied, marked as including 2025', () => {
    const h = byId(r, 1).history;
    expect(h.overallPrevious).toEqual({
      seasons: 4, matches: 25, runs: 410, wickets: 12, catches: 9, playerOfMatch: 3,
      meta: { label: 'All seasons to 2025', includesPreviousYear: true },
    });
  });

  it('never subtracts or adds the two blocks; zero rates are placeholders and are not imported', () => {
    const h = byId(r, 1).history;
    expect(h.previousYear.supplied).toBeUndefined();
    expect(flagCodes(byId(r, 1))).toContain('HISTORY_RATE_PLACEHOLDER');
    expect(h.overallPrevious.runs).toBe(410); // not 410 − 120, not 410 + 120
  });

  it('only-2025 player: both blocks kept, no inconsistency', () => {
    const p = byId(r, 2);
    expect(p.history.previousYear.matches).toBe(5);
    expect(p.history.overallPrevious.seasons).toBe(1);
    expect(flagCodes(p)).not.toContain('HISTORY_INCONSISTENT');
  });

  it('no history: empty list and no allSeasonsData', () => {
    const h = byId(r, 3).history;
    expect(h.previousYear).toBeNull();
    expect(h.overallPrevious).toBeNull();
  });

  it('cumulative only', () => {
    const h = byId(r, 4).history;
    expect(h.previousYear).toBeNull();
    expect(h.overallPrevious).toMatchObject({ seasons: 3, matches: 14, runs: 150, wickets: 0 });
  });

  it('cumulative lower than the 2025 row is a warning; both kept as supplied', () => {
    const p = byId(r, 5);
    expect(flagCodes(p)).toContain('HISTORY_INCONSISTENT');
    expect(p.history.overallPrevious.runs).toBe(80);
    expect(p.history.previousYear.runs).toBe(90);
    expect(r.warnings.some((w) => w.code === 'HISTORY_INCONSISTENT')).toBe(true);
    expect(r.ok).toBe(true);
  });

  it('a zero is a real value, not a missing one', () => {
    expect(byId(r, 2).history.previousYear.playerOfMatch).toBe(0);
    expect(byId(r, 4).history.overallPrevious.wickets).toBe(0);
  });
});

describe('MPL export: history validation edge cases', () => {
  const hist = (prev, all, opts = OPTS) => readHistory({ previousPerformance: prev, ...(all !== undefined ? { allSeasonsData: all } : {}) }, opts);

  it('picks the season before this one from several rows and reports the older ones', () => {
    const h = hist([{ year: 2024, matches: 3, runs: 9 }, { year: 2025, matches: 4, runs: 20 }], { seasons: 2, matches: 7, runs: 29 });
    expect(h.previousYear).toMatchObject({ matches: 4, runs: 20, meta: { label: '2025' } });
    expect(codes(h.flags)).toContain('HISTORY_OLDER_SEASONS');
  });

  it('duplicate season rows: identical → used once; different → not imported', () => {
    const same = hist([{ year: 2025, matches: 4 }, { year: 2025, matches: 4 }], null);
    expect(same.previousYear.matches).toBe(4);
    expect(codes(same.flags)).toContain('HISTORY_DUPLICATE_SEASON');
    const diff = hist([{ year: 2025, matches: 4 }, { year: 2025, matches: 5 }], null);
    expect(diff.previousYear).toBeNull();
    expect(codes(diff.flags)).toContain('HISTORY_DUPLICATE_SEASON');
  });

  it('invalid years and later-than-previous seasons are ignored with a flag', () => {
    const h = hist([{ year: 'abc', matches: 1 }, { year: 1800, matches: 2 }, { year: 2026, matches: 3 }, { year: 2025, matches: 4 }], null);
    expect(h.previousYear.matches).toBe(4);
    expect(codes(h.flags).filter((c) => c === 'HISTORY_YEAR_INVALID').length).toBe(3);
  });

  it('negative and non-numeric values are dropped and flagged, never stored', () => {
    const h = hist([{ year: 2025, matches: 4, runs: -5, wickets: 'x' }], { seasons: 1, matches: -1, runs: 10 });
    expect(h.previousYear).toEqual({ seasons: 1, matches: 4, meta: { label: '2025' } });
    expect(h.overallPrevious.matches).toBeUndefined();
    expect(codes(h.flags)).toContain('HISTORY_FIELD_INVALID');
  });

  it('cumulative with 0 seasons but figures is inconsistent', () => {
    const h = hist([], { seasons: 0, matches: 3, runs: 10 });
    expect(codes(h.flags)).toContain('HISTORY_INCONSISTENT');
  });

  it('structured fields take precedence over the MPL list; a disagreement is reported', () => {
    const h = readHistory({
      previousYearPerformance: { matches: 9, runs: 99 },
      previousPerformance: [{ year: 2025, matches: 4, runs: 20 }],
      allSeasonsData: { seasons: 2, matches: 7, runs: 29 },
    }, OPTS);
    expect(h.format).toBe('structured');
    expect(h.previousYear).toMatchObject({ matches: 9, runs: 99 });
    expect(codes(h.flags)).toContain('HISTORY_FORMAT_CONFLICT');
  });

  it('the MPL list takes precedence over the Previous Statistics text', () => {
    const h = readHistory({
      previousPerformance: [{ year: 2025, matches: 4, runs: 20 }],
      allSeasonsData: { seasons: 2, matches: 7, runs: 29 },
      previousStatistics: 'ASD:- S-2, M-7, R-29 | 2025:- M-4, R-20',
    }, OPTS);
    expect(h.format).toBe('mpl');
    expect(h.overallPrevious.runs).toBe(29);
    expect(codes(h.flags)).toContain('HISTORY_FORMAT_DUPLICATE');
  });

  it('the legacy text format still derives "before last season" (ASD − last season)', () => {
    const h = readHistory({ previousPerformance: 'ASD:- S-3, M-20, R-200 | 2025:- M-5, R-50' }, OPTS);
    expect(h.format).toBe('text');
    expect(h.overallPrevious).toMatchObject({ seasons: 2, matches: 15, runs: 150 });
    expect(h.overallPrevious.meta?.includesPreviousYear).toBeUndefined();
  });
});

describe('career with a cumulative total: the previous season is counted once', () => {
  const prev = { seasons: 1, matches: 6, runs: 120 };
  const cumulative = { seasons: 4, matches: 25, runs: 410 };
  const current = { seasons: 1, matches: 3, runs: 30 };

  it('cumulative (includes 2025) + current season — previous season NOT added again', () => {
    const c = resolveCareer({
      current: { season: 21, perf: current },
      previousYear: { season: 20, perf: prev },
      overall: { toSeason: 20, includesPreviousYear: true, perf: cumulative },
    });
    expect(c.totals).toEqual({ seasons: 5, matches: 28, runs: 440 });
  });

  it('the older "before last season" total still adds the previous season', () => {
    const c = resolveCareer({
      current: { season: 21, perf: current },
      previousYear: { season: 20, perf: prev },
      overall: { toSeason: 19, perf: { seasons: 3, matches: 19, runs: 290 } },
    });
    expect(c.totals).toEqual({ seasons: 5, matches: 28, runs: 440 });
  });

  it('season records covering every season replace the total, and the previous season comes back', () => {
    const rows = [17, 18, 19].map((season) => ({ season, perf: { seasons: 1, matches: 1, runs: 1 } }));
    const c = resolveCareer({
      imported: rows,
      previousYear: { season: 20, perf: prev },
      overall: { toSeason: 20, includesPreviousYear: true, perf: { seasons: 3, matches: 3, runs: 3 } },
    });
    // 3 season rows ≥ 3 seasons in the total → rows used; season 20 is not among them → re-added.
    expect(c.totals).toEqual({ seasons: 4, matches: 9, runs: 123 });
  });

  it('partial season records: the total is used and nothing inside it is added', () => {
    const c = resolveCareer({
      imported: [{ season: 18, perf: { seasons: 1, matches: 2, runs: 5 } }],
      previousYear: { season: 20, perf: prev },
      overall: { toSeason: 20, includesPreviousYear: true, perf: cumulative },
    });
    expect(c.totals).toEqual(cumulative);
  });
});

// Optional check against the real export files (never committed). Run with
//   MPL_PLAYERS_FILE=…/MPL_2026.players.json MPL_TEAMS_FILE=…/MPL_2026.teams.json npm test
// Prints counts only, never personal values.
const realPlayers = process.env.MPL_PLAYERS_FILE;
const realTeams = process.env.MPL_TEAMS_FILE;
describe.skipIf(!(realPlayers && realTeams && fs.existsSync(realPlayers) && fs.existsSync(realTeams)))('real MPL export files (local only)', () => {
  it('validates without errors and drops every private field', () => {
    const players = JSON.parse(fs.readFileSync(realPlayers, 'utf8'));
    const teams = JSON.parse(fs.readFileSync(realTeams, 'utf8'));
    const r = validateAuctionImport({ players, teams }, OPTS);
    expect(r.errors).toEqual([]);
    expect(r.data.players.length).toBe(players.filter((p) => p.auctionStatus === 'sold').length);
    expect(r.data.teams.length).toBe(teams.length);
    const out = JSON.stringify(r.data);
    for (const p of players) if (p.playerPhone) expect(out.includes(String(p.playerPhone))).toBe(false);
    // Every cumulative total is stored as supplied (no arithmetic).
    for (const raw of players) {
      const p = r.data.players.find((x) => x.playerID === raw.playerID);
      if (raw.allSeasonsData && p?.history?.overallPrevious) {
        expect(p.history.overallPrevious.runs).toBe(raw.allSeasonsData.runs);
        expect(p.history.overallPrevious.matches).toBe(raw.allSeasonsData.matches);
      }
    }
  });
});

it('fixture helpers produce consistent teams', () => {
  const t = mplTeam(3, [mplPlayer(9, 3)]);
  expect(t.teamPlayers[0]).toMatchObject({ playerID: 9 });
});
