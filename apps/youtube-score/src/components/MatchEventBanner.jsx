import { memo } from 'react';

const BANNERS = {
  wicket: { text: 'WICKET', cls: 'ev-wicket' },
  six: { text: 'SIX!', cls: 'ev-six' },
  four: { text: 'FOUR!', cls: 'ev-four' },
  noball: { text: 'NO BALL', cls: 'ev-extra' },
  noballFreeHit: { text: 'NO BALL', sub: 'FREE HIT NEXT BALL', cls: 'ev-extra' },
  wide: { text: 'WIDE', cls: 'ev-extra' },
};

/**
 * Section D overlay. A timed banner (event) sits on top of the resting content; it never covers
 * the score panel. `key` = the event version, so a new event restarts the animation.
 */
function MatchEventBanner({ event, lastWicket }) {
  if (!event) return null;
  const b = BANNERS[event.kind];
  if (!b) return null;
  const sub = event.kind === 'wicket' && lastWicket
    ? `${lastWicket.name} ${lastWicket.runs} (${lastWicket.balls})`
    : b.sub;
  return (
    <div key={event.id} className={`event ${b.cls}`}>
      <span className="ev-text">{b.text}</span>
      {sub && <span className="ev-sub">{sub}</span>}
    </div>
  );
}

export default memo(MatchEventBanner);

/** Section D persistent states (not timed): innings break and match result. */
export function StatePanel({ kind, title, text }) {
  return (
    <div className={`state state-${kind}`}>
      <span className="state-title">{title}</span>
      {text && <span className="state-text">{text}</span>}
    </div>
  );
}
