// ANONYMISED fixture with the exact STRUCTURE of the auction app's MongoDB exports
// (MPL_2026.players.json / MPL_2026.teams.json): Extended JSON ids and dates, registration-only
// private fields, the previousPerformance season list and the allSeasonsData cumulative total.
// Every name, number and value here is invented — the real files contain personal data and must
// never be copied into the repository.

const oid = (n) => ({ $oid: n.toString(16).padStart(24, '0') });
const date = (d) => ({ $date: d });

/** One exported player document. history = { prev, all } (null = absent); extra overrides fields. */
export function mplPlayer(playerID, teamID, { prev = null, all = null, extra = {} } = {}) {
  return {
    _id: oid(1000 + playerID),
    playerName: `TEST PLAYER ${playerID}`,
    playerPhone: `90000${String(playerID).padStart(5, '0')}`,
    dateOfBirth: '2000-01-01',
    anniversary: '',
    bloodGroup: 'O+',
    playerAddress: `${playerID} Example Street`,
    fatherName: `TEST FATHER ${playerID}`,
    motherName: `TEST MOTHER ${playerID}`,
    profession: 'Business',
    playerPhoto: { url: `https://img.example.test/p${playerID}.jpg`, public_id: `players/p${playerID}` },
    playingStyle: playerID % 2 ? ['Right Arm Batting', 'Right Arm Bowling'] : ['Left Arm Batting'],
    playerType: ['All Rounder', 'Batsman', 'Bowler'][playerID % 3],
    previousTeam: `OLD TEAM ${playerID % 4}`,
    tShirtSize: 'L',
    pantSize: '32',
    tShirtNumber: playerID,
    tShirtName: `TP${playerID}`,
    playerPool: playerID % 2,
    playerCategory: 'Undefined',
    paymentMethod: 'UPI',
    paymentScreenshot: `https://img.example.test/pay${playerID}.jpg`,
    transactionId: `TXN${playerID}000`,
    practice: 'Yes',
    status: 'sold',
    previousPerformance: prev ? [{ year: 2025, battingAvg: 0, strikeRate: 0, economy: 0, ...prev }] : [],
    createdAt: date('2026-01-10T10:00:00.000Z'),
    updatedAt: date('2026-02-01T10:00:00.000Z'),
    playerID,
    __v: 0,
    previousPoints: 1000 + playerID,
    professionOther: '',
    ...(all ? { allSeasonsData: all } : {}),
    auctionStatus: 'sold',
    auctionUpdatedAt: date('2026-02-01T12:00:00.000Z'),
    soldPoints: 2000 + playerID * 10,
    soldToTeamID: teamID,
    soldToTeamName: `TEST TEAM ${teamID}`,
    ...extra,
  };
}

/** One exported team document with nested teamPlayers. */
export function mplTeam(teamID, players) {
  return {
    _id: oid(9000 + teamID),
    teamID,
    teamName: `TEST TEAM ${teamID}`,
    teamTotalPoints: 100000,
    teamPlayers: players.map((p) => ({
      playerName: p.playerName, playerID: p.playerID, soldPoints: p.soldPoints, playerPool: p.playerPool,
      playerCategory: p.playerCategory, playerType: p.playerType, soldAt: date('2026-02-01T12:00:00.000Z'),
    })),
    initialPoints: 100000,
    maxSquadSize: null,
    minSquadSize: null,
    pairingCode: `PAIR${teamID}`,
    pairingCodeUpdatedAt: date('2026-02-01T12:00:00.000Z'),
    categoryRequirements: [],
    hasBoughtPoolA: false,
  };
}

/**
 * Two teams of four. Player histories cover the cases found in the real export:
 *   1  played several seasons (2025 row + cumulative that includes it)
 *   2  played only 2025 (cumulative == 2025 row)
 *   3  no history at all (empty list, no allSeasonsData)
 *   4  cumulative only (no 2025 row)
 *   5  cumulative runs LOWER than the 2025 row (inconsistent source)
 *   6  previousPoints null, no previous team
 *   7, 8 ordinary
 */
export function mplExport() {
  const players = [
    mplPlayer(1, 1, { prev: { matches: 6, runs: 120, wickets: 3, fielding: 2, mom: 1 }, all: { seasons: 4, matches: 25, runs: 410, wickets: 12, catches: 9, mom: 3 } }),
    mplPlayer(2, 1, { prev: { matches: 5, runs: 44, wickets: 7, fielding: 1, mom: 0 }, all: { seasons: 1, matches: 5, runs: 44, wickets: 7, catches: 1, mom: 0 } }),
    mplPlayer(3, 1),
    mplPlayer(4, 1, { all: { seasons: 3, matches: 14, runs: 150, wickets: 0, catches: 4, mom: 1 } }),
    mplPlayer(5, 2, { prev: { matches: 6, runs: 90, wickets: 1, fielding: 0, mom: 0 }, all: { seasons: 2, matches: 9, runs: 80, wickets: 2, catches: 1, mom: 0 } }),
    mplPlayer(6, 2, { extra: { previousPoints: null, previousTeam: undefined } }),
    mplPlayer(7, 2, { prev: { matches: 4, runs: 10, wickets: 5, fielding: 3, mom: 1 }, all: { seasons: 2, matches: 8, runs: 31, wickets: 9, catches: 5, mom: 1 } }),
    mplPlayer(8, 2),
  ];
  for (const p of players) if (p.previousTeam === undefined) delete p.previousTeam;
  const teams = [mplTeam(1, players.slice(0, 4)), mplTeam(2, players.slice(4))];
  return { players, teams };
}

/** Values that must never appear anywhere in a snapshot, preview or API response. */
export const PRIVATE_MARKERS = [/90000\d{5}/, /Example Street/, /TEST FATHER/, /TEST MOTHER/, /TXN\d+/, /pay\d+\.jpg/, /2000-01-01/, /PAIR\d/];
