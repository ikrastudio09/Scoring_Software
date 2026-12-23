import { memo } from 'react';

const ORD = ['', '1ST', '2ND', '3RD', '4TH'];
const rate = (n) => (n === null || n === undefined ? '–' : Number(n).toFixed(2));

/** "1ST INNINGS", "2ND INNINGS", "SUPER OVER". */
export function inningsLabel(c) {
  if (c.superOver) return `SUPER OVER${c.superOver > 1 ? ` ${c.superOver}` : ''}`;
  return `${ORD[c.inningsNumber] || `${c.inningsNumber}TH`} INNINGS`;
}

/**
 * Projected score: the same display formula the match commentary already uses for its end-of-over
 * line (runs ÷ legal balls × innings balls, rounded). Display only — no scoring value is changed.
 */
export function projectedScore(c, ballsPerOver) {
  if (!c.legalBalls || c.target !== null || !ballsPerOver) return null;
  return Math.round((c.runs / c.legalBalls) * c.maxOvers * ballsPerOver);
}

/** Section C — the focal point: innings, team, score, overs, CRR and projection (or the chase). */
function ScorePanel({ c, team, freeHit, ballsPerOver }) {
  const projected = projectedScore(c, ballsPerOver);
  return (
    <div className="panel score">
      <div className="score-band">
        <span>{inningsLabel(c)}</span>
        {c.target !== null && <span className="band-target">TARGET {c.target}</span>}
        {freeHit && <span className="band-freehit">FREE HIT</span>}
      </div>
      <div className="score-main">
        <span className="score-team">{team?.shortName || ''}</span>
        <span key={`${c.runs}-${c.wickets}`} className="score-runs num tick">
          {c.runs}<span className="score-sep">-</span>{c.wickets}
        </span>
        <span className="score-overs num">
          {c.overs}<span className="score-max"> ({c.maxOvers})</span>
        </span>
      </div>
      <div className="score-sub num">
        {c.target !== null ? (
          <>
            {c.runsNeeded > 0 && c.ballsRemaining > 0
              ? <span>NEED <b>{c.runsNeeded}</b> FROM <b>{c.ballsRemaining}</b></span>
              : <span>CRR <b>{rate(c.crr)}</b></span>}
            {c.rrr !== null && c.runsNeeded > 0 && <><i /><span>RRR <b>{rate(c.rrr)}</b></span></>}
          </>
        ) : (
          <>
            <span>CRR <b>{rate(c.crr)}</b></span>
            {projected !== null && <><i /><span>PROJECTED SCORE <b>{projected}</b></span></>}
          </>
        )}
      </div>
    </div>
  );
}

export default memo(ScorePanel);
