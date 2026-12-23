import { memo } from 'react';

function chipClass(label) {
  if (label.includes('W') && !label.includes('Wd')) return 'chip chip-w';
  if (label === '6') return 'chip chip-6';
  if (label === '4') return 'chip chip-4';
  if (/Wd|Nb|B|LB/.test(label)) return 'chip chip-x';
  return 'chip';
}

/** Section D's resting state: the current bowler's figures and this over, ball by ball. */
function BowlingPanel({ bowler, over }) {
  return (
    <div className="bowl">
      <div className="bowl-top">
        <span className="bowl-label">BOWLER</span>
        <span className="bowl-name">{bowler?.name || '—'}</span>
        {bowler && (
          <span className="bowl-fig num">
            {bowler.wickets}-{bowler.runs}<span className="bowl-ov"> ({bowler.overs})</span>
          </span>
        )}
      </div>
      <div className="bowl-over">
        <span className="bowl-label">OVER {over?.over ?? ''}</span>
        <span className="chips">
          {(over?.balls || []).map((b, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <span key={`${over.over}-${i}`} className={chipClass(b)}>{b === '0' ? '•' : b}</span>
          ))}
        </span>
      </div>
    </div>
  );
}

export default memo(BowlingPanel);
