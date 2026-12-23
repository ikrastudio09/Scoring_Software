import { memo } from 'react';

function Row({ batter, striker }) {
  if (!batter) {
    return <div className="bat-row bat-empty"><span className="bat-arrow" /><span className="bat-name">—</span></div>;
  }
  return (
    <div className={`bat-row${striker ? ' is-striker' : ''}`}>
      <span className="bat-arrow" aria-hidden>{striker ? '▶' : ''}</span>
      <span className="bat-name">{batter.name}</span>
      <span key={batter.runs} className="bat-runs num tick">{batter.runs}</span>
      <span className="bat-balls num">({batter.balls})</span>
    </div>
  );
}

/** Section B: striker (highlighted) and non-striker, straight from live.current. */
function BatsmanPanel({ striker, nonStriker }) {
  return (
    <div className="panel batters">
      <Row batter={striker} striker />
      <Row batter={nonStriker} />
    </div>
  );
}

export default memo(BatsmanPanel);
