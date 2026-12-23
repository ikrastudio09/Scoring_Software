// Timed event banners (WICKET, SIX, FOUR, NO BALL, WIDE) from the socket envelopes.
//
// Fired only for a NEW scoring event:
//   - envelope.type is not MATCH_STATE_UPDATED (that is the snapshot sent on every subscribe /
//     reconnect / result confirmation — never a new ball, so a reconnect never replays a banner)
//   - envelope.version is higher than any version already seen (the server's monotonic event
//     sequence; duplicate or late messages are ignored)
//   - not an UNDO (an undo clears the banner instead)
// The kind comes from the engine's own metadata: envelope.effects and live.lastEvent.label.
import { useEffect, useRef, useState } from 'react';

const SNAPSHOT = 'MATCH_STATE_UPDATED';

/** effects + ball label → banner kind (or null). Priority: wicket > six > four > no-ball > wide. */
export function classifyEvent(effects = [], label = '') {
  if (effects.includes('WICKET')) return 'wicket';
  if (effects.includes('SIX')) return 'six';
  if (effects.includes('FOUR')) return 'four';
  if (effects.includes('BALL') && /Nb/.test(label || '')) return effects.includes('FREE_HIT') ? 'noballFreeHit' : 'noball';
  if (effects.includes('BALL') && /Wd/.test(label || '')) return 'wide';
  return null;
}

export function useMatchEvent(envelope, matchId, durationMs) {
  const [event, setEvent] = useState(null);
  const seen = useRef(null);
  const timer = useRef(null);

  useEffect(() => {
    seen.current = null;
    setEvent(null);
    clearTimeout(timer.current);
  }, [matchId]);

  useEffect(() => {
    if (!envelope || envelope.matchId !== matchId) return;
    const v = envelope.version;
    const isNew = seen.current === null || v > seen.current;
    seen.current = seen.current === null ? v : Math.max(seen.current, v);
    if (envelope.type === SNAPSHOT || !isNew) return;
    const fx = envelope.effects || [];
    if (fx.includes('UNDO')) { clearTimeout(timer.current); setEvent(null); return; }
    const kind = classifyEvent(fx, envelope.live?.lastEvent?.label);
    if (!kind) return;
    clearTimeout(timer.current);
    setEvent({ kind, id: v }); // a newer event replaces the current one
    timer.current = setTimeout(() => setEvent(null), kind === 'wicket' ? Math.round(durationMs * 1.25) : durationMs);
  }, [envelope, matchId, durationMs]);

  useEffect(() => () => clearTimeout(timer.current), []);
  return event;
}
