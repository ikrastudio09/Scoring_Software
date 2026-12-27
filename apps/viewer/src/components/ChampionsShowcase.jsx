import { useState } from 'react';
import { Link } from 'react-router';
import { BRAND } from '@cricket/shared';
import { useCategory } from '../lib/category.jsx';

// The published champions and award winners of ONE category, at the top of its home page.
// Data comes only from GET /api/awards?category=… (the published snapshot); real team logos and
// player photos, with initials on the team colour when an image is missing or fails.

const initials = (name) => (name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

function TeamMark({ team, className, text = 'text-lg' }) {
  const [broken, setBroken] = useState(false);
  if (team?.logoUrl && !broken) {
    return <img src={team.logoUrl} alt="" onError={() => setBroken(true)} className={`${className} rounded-full bg-white object-contain p-1.5`} />;
  }
  return (
    <span className={`${className} ${text} inline-flex items-center justify-center rounded-full font-black tracking-wide text-white`}
      style={{ background: `radial-gradient(circle at 30% 25%, rgb(255 255 255 / .25), transparent 55%), ${team?.color || '#3f3a2e'}` }}>
      {(team?.shortName || initials(team?.name)).slice(0, 3)}
    </span>
  );
}

function PlayerMark({ player, color, className }) {
  const [broken, setBroken] = useState(false);
  if (player?.photoUrl && !broken) {
    return <img src={player.photoUrl} alt="" loading="lazy" onError={() => setBroken(true)} className={`${className} rounded-full bg-neutral-800 object-cover`} />;
  }
  return (
    <span className={`${className} inline-flex items-center justify-center rounded-full text-lg font-bold text-white`}
      style={{ background: `radial-gradient(circle at 30% 25%, rgb(255 255 255 / .22), transparent 55%), ${color || '#3f3a2e'}` }}>
      {initials(player?.name)}
    </span>
  );
}

/** Line-art championship trophy (gold gradient), drawn for this showcase. */
function Trophy({ className }) {
  return (
    <svg viewBox="0 0 120 140" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cs-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f8e7b0" />
          <stop offset=".45" stopColor="#d9b25a" />
          <stop offset="1" stopColor="#8f6a23" />
        </linearGradient>
        <linearGradient id="cs-gold-soft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3d98f" stopOpacity=".55" />
          <stop offset="1" stopColor="#b8892b" stopOpacity=".08" />
        </linearGradient>
      </defs>
      <path d="M32 14h56v26c0 17-12.5 31-28 31S32 57 32 40V14Z" fill="url(#cs-gold-soft)" stroke="url(#cs-gold)" strokeWidth="3" />
      <path d="M32 22H16c0 16 7 25 18 27M88 22h16c0 16-7 25-18 27" fill="none" stroke="url(#cs-gold)" strokeWidth="3" strokeLinecap="round" />
      <path d="M44 24c0 14 4 24 9 29" fill="none" stroke="#fff6d6" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
      <path d="M54 71h12v18H54z" fill="url(#cs-gold)" />
      <path d="M42 89h36l4 12H38l4-12Z" fill="url(#cs-gold)" />
      <rect x="32" y="101" width="56" height="16" rx="2" fill="none" stroke="url(#cs-gold)" strokeWidth="3" />
      <path d="M46 109h28" stroke="url(#cs-gold)" strokeWidth="2" strokeLinecap="round" />
      <path d="M60 32l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8L60 32Z" fill="#fff3c4" fillOpacity=".9" />
    </svg>
  );
}

const AWARD_ICON = {
  manOfTheSeries: 'M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.5Z',
  bestBatsman: 'M15 3.5l5.5 5.5-9.5 9.5H5.5V13L15 3.5ZM3.5 20.5l2-2',
  bestBowler: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM6 9c4 1.2 8 1.2 12 0M6 15c4-1.2 8-1.2 12 0',
  risingStar: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z',
};
function AwardGlyph({ k }) {
  return (
    <svg viewBox="0 0 24 24" className="cs-glyph mx-auto h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={AWARD_ICON[k] || AWARD_ICON.manOfTheSeries} />
    </svg>
  );
}

/** Silver medal with a "2" for the runner-up label. */
function SilverMedal({ className }) {
  return (
    <svg viewBox="0 0 24 28" className={className} aria-hidden="true">
      <defs><linearGradient id="cs-silver" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".5" stopColor="#b8bec8" /><stop offset="1" stopColor="#6b7280" /></linearGradient></defs>
      <path d="M7 1h4l2 7H9L7 1Zm10 0h-4l-2 7h4l2-7Z" fill="#94a3b8" fillOpacity=".7" />
      <circle cx="12" cy="17.5" r="8.5" fill="url(#cs-silver)" />
      <circle cx="12" cy="17.5" r="6.2" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth=".8" />
      <text x="12" y="21.3" textAnchor="middle" fontSize="10" fontWeight="800" fill="#374151" fontFamily="system-ui, sans-serif">2</text>
    </svg>
  );
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fmt = (v, d = 0) => (v === null || v === undefined ? null : Number(v).toFixed(d));
/** One-line statistical highlight for an award, only from numbers that exist. */
function highlight(a) {
  const s = a.stats;
  if (!s) return null;
  const parts = [];
  if (a.highlight === 'batting') {
    if (s.runs) parts.push(plural(s.runs, 'run'));
    if (s.runs && fmt(s.strikeRate, 1)) parts.push(`SR ${fmt(s.strikeRate, 1)}`);
  } else if (a.highlight === 'bowling') {
    if (s.wickets) parts.push(plural(s.wickets, 'wicket'));
    if (s.wickets && fmt(s.economy, 2)) parts.push(`Econ ${fmt(s.economy, 2)}`);
  } else {
    if (s.runs) parts.push(plural(s.runs, 'run'));
    if (s.wickets) parts.push(plural(s.wickets, 'wkt'));
    if (s.playerOfMatch) parts.push(`${s.playerOfMatch}× POTM`);
  }
  if (!parts.length && s.matches) parts.push(plural(s.matches, 'match', 'matches'));
  return parts.join(' · ') || null;
}

function IndividualAward({ award, delay }) {
  const { path } = useCategory();
  const hl = highlight(award);
  return (
    <div className="cs-rise cs-card w-[calc(50%-0.375rem)] rounded-2xl p-4 text-center sm:w-48 lg:w-52" style={{ animationDelay: `${delay}ms` }} data-testid={`showcase-${award.key}`}>
      <AwardGlyph k={award.key} />
      <p className="cs-eyebrow mt-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] sm:text-[11px]">{award.title}</p>
      <div className="cs-ring mx-auto mt-3 w-fit rounded-full p-[2px]">
        <PlayerMark player={award.player} color={award.team?.color} className="h-16 w-16 sm:h-20 sm:w-20" />
      </div>
      <Link to={path(`/players/${award.player.id}`)} className="mt-3 block truncate text-sm font-bold text-white hover:text-amber-200 sm:text-base">{award.player.name}</Link>
      {award.team && (
        <p className="mt-0.5 flex items-center justify-center gap-1.5 truncate text-xs text-neutral-400">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: award.team.color || '#a3a3a3' }} />
          <span className="truncate">{award.team.name}</span>
        </p>
      )}
      {hl && <p className="cs-stat mt-2 text-[11px] font-semibold tracking-wide tnum sm:text-xs">{hl}</p>}
    </div>
  );
}

export default function ChampionsShowcase({ data }) {
  const { path, category } = useCategory();
  const by = Object.fromEntries(data.awards.map((a) => [a.key, a]));
  const winner = by.winner?.team;
  const runnerUp = by.runnerUp?.team;
  const individuals = data.awards.filter((a) => a.type === 'player' && a.player);
  const season = data.season || BRAND.season;
  if (!winner) return null;

  return (
    <section className="cs relative mb-6 overflow-hidden rounded-3xl px-4 pb-6 pt-7 sm:px-8 sm:pb-8 sm:pt-9" aria-label={`${category?.name || ''} champions and awards`} data-testid="champions-showcase">
      <div className="cs-lines pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="cs-halo pointer-events-none absolute left-1/2 top-0 h-80 w-[36rem] max-w-full -translate-x-1/2" aria-hidden="true" />

      <div className="relative">
        <p className="cs-rise flex items-center justify-center gap-3 text-center text-[10px] font-semibold uppercase tracking-[0.28em] text-amber-100/70 sm:text-xs">
          <span className="cs-rule hidden h-px w-12 sm:block" />
          {BRAND.shortName} Season {season} · {data.category?.name || category?.name}
          <span className="cs-rule hidden h-px w-12 sm:block" />
        </p>

        {/* Champions — always the dominant element */}
        <div className="mt-4 flex flex-col items-center text-center">
          <Trophy className="cs-rise cs-trophy h-20 w-auto sm:h-28" />
          <h2 className="cs-rise cs-gold-text mt-2 text-[2.1rem] font-black uppercase leading-none tracking-[0.22em] sm:text-6xl sm:tracking-[0.3em]" style={{ animationDelay: '80ms' }}>Champions</h2>
          <Link to={path(`/teams/${winner.id}`)} className="cs-rise group mt-5 flex flex-col items-center gap-3 sm:mt-6 sm:flex-row sm:gap-5" style={{ animationDelay: '160ms' }} data-testid="showcase-winner">
            <span className="cs-ring cs-ring-strong rounded-full p-[3px]">
              <TeamMark team={winner} className="h-24 w-24 sm:h-28 sm:w-28" text="text-2xl" />
            </span>
            <span className="sm:text-left">
              <span className="block text-3xl font-black leading-tight text-white group-hover:text-amber-100 sm:text-5xl">{winner.name}</span>
              <span className="mt-1.5 block text-xs font-semibold uppercase tracking-[0.32em] text-amber-200/85 sm:text-sm">Season {season} Winners</span>
            </span>
          </Link>
        </div>

        {/* Runner-up — clearly second, still prominent */}
        {runnerUp && (
          <div className="cs-rise mt-7 flex justify-center sm:mt-8" style={{ animationDelay: '240ms' }}>
            <Link to={path(`/teams/${runnerUp.id}`)} className="cs-runner group flex w-full max-w-lg items-center gap-4 rounded-2xl px-4 py-4 sm:gap-6 sm:px-7 sm:py-5" data-testid="showcase-runnerUp">
              <span className="cs-ring-silver shrink-0 rounded-full p-[2.5px]">
                <TeamMark team={runnerUp} className="h-16 w-16 sm:h-20 sm:w-20" text="text-base sm:text-lg" />
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className="cs-silver-text flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.3em] sm:text-xs">
                  <SilverMedal className="h-5 w-4 shrink-0" />Runner-up
                </span>
                <span className="mt-1 block truncate text-2xl font-extrabold leading-tight text-white group-hover:text-slate-200 sm:text-[2rem]">{runnerUp.name}</span>
                <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-[0.25em] text-neutral-400">Season {season} Finalists</span>
              </span>
            </Link>
          </div>
        )}

        {/* Individual awards */}
        {individuals.length > 0 && (
          <>
            <div className="my-6 flex items-center justify-center gap-3 sm:my-8" aria-hidden="true">
              <span className="cs-rule h-px w-16 sm:w-28" />
              <span className="h-1.5 w-1.5 rotate-45 bg-amber-300/70" />
              <span className="cs-rule h-px w-16 sm:w-28" />
            </div>
            <div className="flex flex-wrap justify-center gap-3 sm:gap-4">
              {individuals.map((a, i) => <IndividualAward key={a.key} award={a} delay={320 + i * 70} />)}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
