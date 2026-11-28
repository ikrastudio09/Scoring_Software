import { useEffect, useState } from 'react';
import { useApi } from '@cricket/client';
import { api } from '../lib/runtime.js';
import { Avatar, Card, PlayerLink } from './ui.jsx';

function line(p) {
  const parts = [];
  if (p.batting && (p.batting.runs || p.batting.balls)) parts.push(`${p.batting.runs}${p.batting.out ? '' : '*'} (${p.batting.balls})`);
  if (p.bowling) parts.push(`${p.bowling.wickets}/${p.bowling.runs} (${p.bowling.overs})`);
  const f = p.fielding || {};
  const fl = (f.catches || 0) + (f.runOuts || 0) + (f.stumpings || 0);
  if (fl) parts.push(`${fl} fielding`);
  return parts.join(' · ');
}

/**
 * Result card: Player of the Match = the winning team's player with the highest match impact
 * (computed by the server, GET /matches/:id/mvp → potm). An additional display: the Match MVP list
 * below it is unchanged. `awarded` = the player the scorer confirmed, shown only if different.
 */
export default function PlayerOfMatch({ matchId, version, awarded }) {
  const { data, reload } = useApi(api, `/matches/${matchId}/mvp`, [matchId]);
  const [photoFailed, setPhotoFailed] = useState(false);
  useEffect(() => { if (version) reload(); }, [version]); // eslint-disable-line react-hooks/exhaustive-deps
  const potm = data?.potm;
  if (!potm || potm.reason === 'in_progress') return null;
  if (!potm.available) {
    return (
      <Card className="flex items-center gap-3 px-4 py-3" data-testid="potm-unavailable">
        <span className="text-xl leading-none opacity-40" aria-hidden>🏆</span>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Player of the Match</p>
          <p className="text-sm text-slate-500">{potm.message}</p>
        </div>
      </Card>
    );
  }
  const other = awarded?.id && awarded.name && awarded.id !== potm.playerId ? awarded : null;
  return (
    <Card className="overflow-hidden" data-testid="potm">
      <div className="flex items-center gap-4 bg-gradient-to-r from-amber-50 to-white px-4 py-4">
        <div className="relative">
          {/* A missing or broken photo falls back to initials in the team colour. */}
          {potm.photoUrl && !photoFailed
            ? <img src={potm.photoUrl} alt="" loading="lazy" onError={() => setPhotoFailed(true)} className="h-16 w-16 shrink-0 rounded-full bg-slate-200 object-cover ring-2 ring-amber-300" />
            : <Avatar name={potm.name} color={potm.teamInfo?.color} size="h-16 w-16 text-base ring-2 ring-amber-300" />}
          <span className="absolute -bottom-1 -right-1 text-lg leading-none" aria-hidden>🏆</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">Player of the Match</p>
          <PlayerLink id={potm.playerId} className="block truncate text-lg font-bold leading-tight">{potm.name}</PlayerLink>
          <p className="truncate text-xs text-slate-500">{potm.teamInfo?.name}</p>
          {line(potm) && <p className="tnum mt-0.5 text-xs text-slate-700">{line(potm)}</p>}
        </div>
        <div className="shrink-0 text-right">
          <p className="tnum text-2xl font-black leading-none text-slate-900">{Math.round(potm.impact.total)}</p>
          <p className="text-[10px] uppercase tracking-wide text-slate-400">MVP points</p>
        </div>
      </div>
      {other && (
        <p className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500">
          Awarded at confirmation: <PlayerLink id={other.id} className="font-semibold">{other.name}</PlayerLink>
        </p>
      )}
    </Card>
  );
}
