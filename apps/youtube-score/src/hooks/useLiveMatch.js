// Live match state for the graphics.
//
//   ?matchId=<id>  pinned to that match
//   (no matchId)   AUTOMATIC, like the LED: the live match, else the match whose toss is done
//                  (GET /api/live + /api/overview), re-checked on every MATCH_STATUS_CHANGED
//                  tournament event and every 30 s. One fixed OBS URL for the whole tournament.
//
// Data: REST snapshot (GET /api/matches/:id/live) + socket updates through the shared
// useLiveMatch hook (version-guarded, re-fetches after a reconnect).
import { useEffect, useState } from 'react';
import { useConnectionStatus, useLiveMatch as useSharedLiveMatch } from '@cricket/client';
import { api } from '../services/api.js';
import { live } from '../services/socket.js';

const OBJECT_ID = /^[a-f0-9]{24}$/i;

function useFollowedMatchId(pinned) {
  const [id, setId] = useState(pinned || null);
  useEffect(() => {
    if (pinned) return undefined;
    let timer;
    let stopped = false;
    // Same rule as the LED display: the one live match of the tournament (any category), else a
    // match whose toss is done (READY). A finished match stays on air until the next one is picked.
    const pick = async () => {
      clearTimeout(timer);
      try {
        const [now, overview] = await Promise.all([api.get('/live'), api.get('/overview')]);
        const ready = overview?.categories?.find((c) => c.next?.status === 'READY');
        const nextId = now?.live ? now.matchId : ready?.next.id;
        if (!stopped && nextId) setId(nextId);
      } catch { /* keep the current match */ }
      // Safety net (status events normally drive this), same 30 s as the LED.
      if (!stopped) timer = setTimeout(pick, 30000);
    };
    pick();
    // The server caches /api/overview for 2 s, so the answer right after a status event can be from
    // just before it: check again once that cache has expired (switch within ~3 s, not 30 s).
    let retry;
    const off = live.onTournament((e) => {
      if (e.type !== 'MATCH_STATUS_CHANGED') return;
      pick();
      clearTimeout(retry);
      retry = setTimeout(pick, 2600);
    });
    return () => { stopped = true; clearTimeout(timer); clearTimeout(retry); off(); };
  }, [pinned]);
  return id;
}

export function useBroadcastMatch(pinnedId) {
  const invalidId = Boolean(pinnedId) && !OBJECT_ID.test(pinnedId);
  const matchId = useFollowedMatchId(invalidId ? null : pinnedId);
  const effectiveId = invalidId ? null : matchId;
  const status = useConnectionStatus(live);
  const { live: view, lastEnvelope, error, refresh } = useSharedLiveMatch({ api, live, matchId: effectiveId, channel: 'viewer' });

  // If the socket is down, converge over REST every 10 s until it is back (no UI is shown).
  useEffect(() => {
    if (!effectiveId || status === 'connected') return undefined;
    const t = setInterval(refresh, 10000);
    return () => clearInterval(t);
  }, [effectiveId, status, refresh]);

  const notFound = invalidId || (error && [400, 404].includes(error.status));
  return { matchId: effectiveId, view, lastEnvelope, notFound, waiting: !pinnedId && !matchId };
}
