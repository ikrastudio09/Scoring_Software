import { useEffect, useMemo, useState } from 'react';
import { useApi } from '@cricket/client';
import { awardsFor } from '@cricket/shared';
import { api } from '../lib/runtime.js';
import { useCategory } from '../lib/category.jsx';
import { Button, Card, ErrorBox, Input, Modal, PageHeader, Select, Spinner, useToast } from '../components/ui.jsx';

// Tournament Management → Awards & Champions. The administrator picks every recipient; the
// statistics next to each player only help the decision — nothing is selected automatically.
// Save draft (private) → final completed and confirmed → Publish (the category home page shows
// it). Each category (Men's / Ladies / Kids) has its own selection and publication.

const ICONS = {
  winner: 'M7 4h10v3a5 5 0 0 1-10 0V4Zm-3 1h3v2a3 3 0 0 1-3-2Zm16 0h-3v2a3 3 0 0 0 3-2ZM10 13h4v3h-4zM8 19h8v1H8z',
  runnerUp: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3Z',
  manOfTheSeries: 'M12 2l3 6 6 1-4.5 4.3L17.6 20 12 17l-5.6 3 1.1-6.7L3 9l6-1 3-6Z',
  bestBatsman: 'M14.5 3.5l6 6-9 9H5.5v-6l9-9ZM4 20h3',
  bestBowler: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-6 9c3-1 9-1 12 0',
  risingStar: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',
};
function AwardIcon({ k }) {
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 ring-1 ring-amber-200">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[k]} /></svg>
    </span>
  );
}

function Logo({ team, size = 'h-10 w-10 text-xs' }) {
  const [broken, setBroken] = useState(false);
  if (team?.logoUrl && !broken) return <img src={team.logoUrl} alt="" onError={() => setBroken(true)} className={`${size} shrink-0 rounded-full bg-white object-contain ring-1 ring-slate-200`} />;
  return <span className={`${size} inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white`} style={{ background: team?.color || '#64748b' }}>{(team?.shortName || '?').slice(0, 3)}</span>;
}
function Photo({ player, color, size = 'h-10 w-10 text-xs' }) {
  const [broken, setBroken] = useState(false);
  if (player?.photoUrl && !broken) return <img src={player.photoUrl} alt="" loading="lazy" onError={() => setBroken(true)} className={`${size} shrink-0 rounded-full bg-slate-200 object-cover`} />;
  const initials = (player?.name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return <span className={`${size} inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white`} style={{ background: color || '#64748b' }}>{initials}</span>;
}

const n = (v, d = 0) => (v === null || v === undefined ? '–' : Number(v).toFixed(d));
/** The numbers shown next to a player, by the kind of award. */
function statCells(kind, s) {
  if (kind === 'batting') return [['Runs', n(s?.runs)], ['SR', n(s?.strikeRate, 1)], ['M', n(s?.matches)]];
  if (kind === 'bowling') return [['Wkts', n(s?.wickets)], ['Econ', n(s?.economy, 2)], ['M', n(s?.matches)]];
  return [['Impact', n(s?.impact)], ['Runs', n(s?.runs)], ['Wkts', n(s?.wickets)], ['POTM', n(s?.playerOfMatch)]];
}
const SORTS = {
  name: { label: 'Name', fn: (a, b) => a.name.localeCompare(b.name) },
  runs: { label: 'Runs', fn: (a, b) => (b.stats?.runs ?? -1) - (a.stats?.runs ?? -1) },
  wickets: { label: 'Wickets', fn: (a, b) => (b.stats?.wickets ?? -1) - (a.stats?.wickets ?? -1) },
  impact: { label: 'Impact', fn: (a, b) => (b.stats?.impact ?? -1) - (a.stats?.impact ?? -1) },
};

function PlayerPicker({ award, players, value, onPick, onClose }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('name');
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return players.filter((p) => !t || p.name.toLowerCase().includes(t) || p.team?.name.toLowerCase().includes(t)).sort(SORTS[sort].fn);
  }, [players, q, sort]);
  return (
    <Modal open wide onClose={onClose} title={`Select ${award.label}`}>
      <div className="mb-3 flex gap-2">
        <Input autoFocus placeholder="Search player or team…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search players" />
        <div className="w-40 shrink-0"><Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">{Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>Sort: {s.label}</option>)}</Select></div>
      </div>
      <p className="mb-2 text-xs text-slate-500">This season&apos;s numbers are shown to help you decide. The recipient is your choice.</p>
      <ul className="max-h-[55dvh] divide-y divide-slate-100 overflow-y-auto rounded-lg ring-1 ring-slate-200" data-testid="player-options">
        {rows.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onPick(p.id)}
              className={`flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-teal-50 ${p.id === value ? 'bg-teal-50' : ''}`}>
              <Photo player={p} color={p.team?.color} size="h-9 w-9 text-[10px]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{p.name}{!p.active && <span className="ml-1 text-xs font-normal text-slate-400">(inactive)</span>}</span>
                <span className="block truncate text-xs text-slate-500">{p.team?.name || 'No team'}</span>
              </span>
              <span className="hidden gap-3 sm:flex">
                {statCells(award.highlight, p.stats).map(([l, v]) => <span key={l} className="w-12 text-right"><span className="block text-[10px] uppercase text-slate-400">{l}</span><span className="text-sm font-semibold tabular-nums">{v}</span></span>)}
              </span>
              {p.id === value && <span className="text-xs font-semibold text-teal-700">Selected</span>}
            </button>
          </li>
        ))}
        {!rows.length && <li className="p-4 text-sm text-slate-500">No player matches “{q}”.</li>}
      </ul>
    </Modal>
  );
}

function TeamPicker({ award, teams, value, blocked, onPick, onClose }) {
  return (
    <Modal open onClose={onClose} title={`Select ${award.label}`}>
      <div className="grid gap-2 sm:grid-cols-2" data-testid="team-options">
        {teams.map((t) => {
          const taken = t.id === blocked;
          return (
            <button key={t.id} type="button" disabled={taken} onClick={() => onPick(t.id)}
              className={`flex items-center gap-3 rounded-lg p-2.5 text-left ring-1 disabled:cursor-not-allowed disabled:opacity-40 ${t.id === value ? 'bg-teal-50 ring-teal-600' : 'ring-slate-200 hover:bg-slate-50'}`}>
              <Logo team={t} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{t.name}</span>
                <span className="block text-xs text-slate-500">{taken ? (award.key === 'winner' ? 'Selected as runner-up' : 'Selected as winner') : t.shortName}</span>
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

function AwardCard({ award, team, player, onEdit, onClear, warn }) {
  const chosen = award.type === 'team' ? team : player;
  return (
    <Card className={`flex flex-col p-4 ${award.key === 'winner' ? 'ring-amber-300' : ''}`} data-testid={`award-${award.key}`}>
      <div className="mb-3 flex items-center gap-3">
        <AwardIcon k={award.key} />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">{award.label}</h3>
          <p className={`text-xs font-medium ${chosen ? 'text-emerald-700' : 'text-amber-700'}`}>{chosen ? 'Selected' : 'Not selected'}</p>
        </div>
      </div>
      <div className="flex min-h-14 flex-1 items-center gap-3 rounded-lg bg-slate-50 p-2.5">
        {award.type === 'team' && team && <><Logo team={team} size="h-12 w-12 text-sm" /><span className="min-w-0"><span className="block truncate font-semibold">{team.name}</span><span className="text-xs text-slate-500">{team.shortName}</span></span></>}
        {award.type === 'player' && player && <><Photo player={player} color={player.team?.color} size="h-12 w-12 text-sm" /><span className="min-w-0"><span className="block truncate font-semibold">{player.name}</span><span className="block truncate text-xs text-slate-500">{player.team?.name}</span></span></>}
        {!chosen && <span className="text-sm text-slate-400">No recipient yet</span>}
      </div>
      {award.type === 'player' && player?.stats && (
        <div className="mt-2 flex gap-4 px-1 text-xs text-slate-500">{statCells(award.highlight, player.stats).map(([l, v]) => <span key={l}>{l} <b className="tabular-nums text-slate-800">{v}</b></span>)}</div>
      )}
      {warn && <p className="mt-2 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800 ring-1 ring-amber-200">{warn}</p>}
      <div className="mt-3 flex gap-2">
        <Button size="px-3 py-1.5 text-xs" variant="secondary" onClick={onEdit}>{chosen ? 'Change' : 'Select'}</Button>
        {chosen && <Button size="px-3 py-1.5 text-xs" variant="ghost" onClick={onClear}>Clear</Button>}
      </div>
    </Card>
  );
}

const fmt = (d) => (d ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(d)) : '');

export default function Awards() {
  const toast = useToast();
  const { categories, key, select, scoped, category } = useCategory();
  const state = useApi(api, scoped('/admin/awards'));
  const cands = useApi(api, scoped('/admin/awards/candidates'));
  const [sel, setSel] = useState(null);
  const [picking, setPicking] = useState(null);
  const [confirm, setConfirm] = useState(null); // 'publish' | 'unpublish'
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const data = state.data;
  // The server's draft is the starting point every time it (or the category) changes.
  useEffect(() => { if (data && data.category.key === key) setSel(data.draft); }, [data, key]);

  const defs = awardsFor(key);
  const teams = cands.data?.teams || [];
  const players = cands.data?.players || [];
  const teamById = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  if ((state.loading && !data) || (cands.loading && !cands.data)) return <Spinner />;
  if (state.error && !data) return <ErrorBox error={state.error} onRetry={state.reload} />;
  if (!data || !sel || data.category.key !== key) return <Spinner />;

  const dirty = JSON.stringify(sel) !== JSON.stringify(data.draft);
  const missing = defs.filter((a) => !sel[a.key]);
  const { completion } = data;
  const finalDone = (f) => ['COMPLETED', 'ABANDONED'].includes(f.status) && f.confirmed;
  const pendingFinal = completion.finals.find((f) => !finalDone(f)) || null;
  const final = [...completion.finals].reverse().find(finalDone) || null; // the decided final (result hints)
  const published = data.status === 'published';

  const switchCategory = (k) => {
    if (k === key) return;
    if (dirty && !window.confirm('Discard the unsaved award changes for this category?')) return;
    select(k);
  };
  const run = async (fn, okMsg) => {
    setBusy(true);
    setErr(null);
    try {
      const out = await fn();
      state.setData(out);
      setSel(out.draft);
      toast(okMsg, 'success');
      return true;
    } catch (e) {
      setErr(e);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const saveDraft = () => run(() => api.put(scoped('/admin/awards'), { selections: sel }), 'Draft saved');
  const doPublish = async () => {
    const saved = !dirty || await run(() => api.put(scoped('/admin/awards'), { selections: sel }), 'Draft saved');
    if (saved) await run(() => api.post(scoped('/admin/awards/publish'), {}), `${category?.name || ''} awards published`);
    setConfirm(null);
  };
  const doUnpublish = async () => {
    await run(() => api.post(scoped('/admin/awards/unpublish'), {}), 'Awards unpublished');
    setConfirm(null);
  };

  const publishBlock = missing.length ? `Select every award first (${missing.length} missing)`
    : !completion.concluded ? (completion.hasFinal ? 'The final must be completed and its result confirmed' : 'No final has been scheduled for this category')
      : null;

  // Non-blocking hint: the final's result differs from the chosen champions.
  const resultWarn = (k) => {
    if (!final?.winner || !sel[k]) return null;
    const expected = k === 'winner' ? final.winner : final.loser;
    return expected && expected.id !== sel[k] ? `The final's result shows ${expected.name} as ${k === 'winner' ? 'winner' : 'runner-up'}.` : null;
  };

  const statusChip = published
    ? (data.hasUnpublishedChanges || dirty ? ['Published · changes not yet published', 'bg-amber-100 text-amber-800'] : ['Published', 'bg-emerald-100 text-emerald-800'])
    : ['Draft · not public', 'bg-slate-200 text-slate-700'];

  return (
    <div className="pb-24">
      <PageHeader title="Awards & Champions">
        <div className="flex rounded-lg bg-slate-200 p-0.5" role="tablist" aria-label="Awards category">
          {categories.map((c) => (
            <button key={c.key} type="button" role="tab" aria-selected={c.key === key} onClick={() => switchCategory(c.key)}
              className={`rounded-md px-3 py-1.5 text-sm font-semibold ${c.key === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>{c.name}</button>
          ))}
        </div>
      </PageHeader>

      <Card className="mb-4 grid gap-3 p-4 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Publication</p>
          <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusChip[1]}`} data-testid="publication-status">{statusChip[0]}</span>
          {data.publishedAt && published && <p className="mt-1 text-xs text-slate-500">by {data.publishedBy?.username} · {fmt(data.publishedAt)}</p>}
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Selection</p>
          <p className="mt-1 font-semibold">{defs.length - missing.length} of {defs.length} selected{dirty && <span className="ml-2 text-xs font-medium text-amber-700">unsaved changes</span>}</p>
          {data.updatedAt && <p className="text-xs text-slate-500">Draft saved by {data.updatedBy?.username} · {fmt(data.updatedAt)}</p>}
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Tournament</p>
          {completion.concluded
            ? <p className="mt-1 font-semibold text-emerald-700">Concluded{final?.resultText ? ` · ${final.resultText}` : ''}</p>
            : <p className="mt-1 font-semibold text-amber-700">{completion.hasFinal ? `Final (Match ${pendingFinal?.number}) not completed and confirmed yet` : 'No final scheduled yet'}</p>}
          <p className="text-xs text-slate-500">Publishing is possible once the {category?.name} final is confirmed.</p>
        </div>
      </Card>

      <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-500">Team awards</h2>
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        {defs.filter((a) => a.type === 'team').map((a) => (
          <AwardCard key={a.key} award={a} team={teamById.get(sel[a.key])} warn={resultWarn(a.key)}
            onEdit={() => setPicking(a)} onClear={() => setSel({ ...sel, [a.key]: null })} />
        ))}
      </div>

      <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-500">Individual awards</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {defs.filter((a) => a.type === 'player').map((a) => (
          <AwardCard key={a.key} award={a} player={playerById.get(sel[a.key])}
            onEdit={() => setPicking(a)} onClear={() => setSel({ ...sel, [a.key]: null })} />
        ))}
      </div>

      <div className="mt-4"><ErrorBox error={err} /></div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-3">
          <p className="mr-auto text-xs text-slate-500">{publishBlock || (published && !dirty && !data.hasUnpublishedChanges ? 'The showcase is live on the home page.' : 'Ready to publish.')}</p>
          {published && <Button variant="secondary" disabled={busy} onClick={() => setConfirm('unpublish')}>Unpublish</Button>}
          <Button variant="secondary" disabled={busy || !dirty} onClick={saveDraft}>Save draft</Button>
          <Button disabled={busy || Boolean(publishBlock) || (published && !dirty && !data.hasUnpublishedChanges)} onClick={() => setConfirm('publish')}>
            {published ? 'Publish changes' : 'Publish awards'}
          </Button>
        </div>
      </div>

      {picking?.type === 'team' && (
        <TeamPicker award={picking} teams={teams} value={sel[picking.key]} blocked={sel[picking.key === 'winner' ? 'runnerUp' : 'winner']}
          onClose={() => setPicking(null)} onPick={(id) => { setSel({ ...sel, [picking.key]: id }); setPicking(null); }} />
      )}
      {picking?.type === 'player' && (
        <PlayerPicker award={picking} players={players} value={sel[picking.key]}
          onClose={() => setPicking(null)} onPick={(id) => { setSel({ ...sel, [picking.key]: id }); setPicking(null); }} />
      )}

      <Modal open={confirm === 'publish'} onClose={() => setConfirm(null)} title={`Publish ${category?.name} awards`}
        footer={<><Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button><Button disabled={busy} onClick={doPublish}>Publish to home page</Button></>}>
        <p className="mb-3 text-sm text-slate-600">Check every recipient. Once published, the {category?.name} home page shows them immediately.</p>
        <ul className="divide-y divide-slate-100 rounded-lg ring-1 ring-slate-200">
          {defs.map((a) => {
            const t = a.type === 'team' ? teamById.get(sel[a.key]) : null;
            const p = a.type === 'player' ? playerById.get(sel[a.key]) : null;
            return (
              <li key={a.key} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="text-slate-500">{a.label}</span>
                <span className="text-right font-semibold">{t?.name || p?.name}{p && <span className="block text-xs font-normal text-slate-500">{p.team?.name}</span>}</span>
              </li>
            );
          })}
        </ul>
      </Modal>
      <Modal open={confirm === 'unpublish'} onClose={() => setConfirm(null)} title={`Unpublish ${category?.name} awards`}
        footer={<><Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" disabled={busy} onClick={doUnpublish}>Unpublish</Button></>}>
        <p className="text-sm text-slate-600">The champions showcase is removed from the {category?.name} home page straight away. Your selections are kept as a draft so you can correct and publish again.</p>
      </Modal>
    </div>
  );
}
