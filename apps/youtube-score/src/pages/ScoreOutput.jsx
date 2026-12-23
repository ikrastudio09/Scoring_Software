import { useEffect, useState } from 'react';
import BroadcastScorebar, { MatchNotFound } from '../components/BroadcastScorebar.jsx';
import { useBroadcastMatch } from '../hooks/useLiveMatch.js';
import { useMatchEvent } from '../hooks/useMatchEvent.js';

const params = new URLSearchParams(window.location.search);
const MATCH_ID = params.get('matchId') || params.get('match') || null;
// Banner time in ms (?eventMs=4500); wickets stay 25 % longer. Clamped to 1.5–15 s.
const EVENT_MS = Math.min(15000, Math.max(1500, Number(params.get('eventMs')) || 4500));
// Distance of the graphic from the bottom of the 1920×1080 canvas (?bottom=48), 0–600 px.
const BOTTOM = Math.min(600, Math.max(0, Number(params.get('bottom') ?? 48) || 0));

/** Design size is 1920×1080; any other window size (preview in a browser) is scaled to fit. */
function useCanvasScale() {
  const calc = () => Math.min(window.innerWidth / 1920, window.innerHeight / 1080) || 1;
  const [scale, setScale] = useState(calc);
  useEffect(() => {
    const on = () => setScale(calc());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return scale;
}

export default function ScoreOutput() {
  const scale = useCanvasScale();
  const { matchId, view, lastEnvelope, notFound } = useBroadcastMatch(MATCH_ID);
  const event = useMatchEvent(lastEnvelope, matchId, EVENT_MS);

  // Nothing is drawn until real data is there: no loader, no "disconnected" UI on air.
  let content = null;
  if (notFound) content = <MatchNotFound />;
  else if (view && view.matchId === matchId) content = <BroadcastScorebar view={view} event={event} />;

  return (
    <div className="canvas" style={{ transform: `scale(${scale})`, '--bottom': `${BOTTOM}px` }}>
      {content}
    </div>
  );
}
