import { useState } from 'react';
import { BRAND, ORGANISERS, partnerName, sortedSponsors } from '@cricket/shared';
import { Card, SectionTitle } from '../components/ui.jsx';

/**
 * A partner's logo inside a fixed box (aspect ratio preserved). Without a logo — or if the file
 * fails to load — a neutral placeholder with the designation, never a stand-in logo.
 */
function PartnerLogo({ partner, className = 'h-16' }) {
  const [failed, setFailed] = useState(false);
  if (partner.logo && !failed) {
    return (
      <div className={`flex w-full items-center justify-center ${className}`}>
        <img src={`/${partner.logo}`} alt={partnerName(partner)} loading="lazy" onError={() => setFailed(true)} className="max-h-full max-w-full object-contain" />
      </div>
    );
  }
  return (
    <div className={`flex w-full items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-2 text-center text-[11px] font-medium text-slate-400 ${className}`}>
      Logo coming soon
    </div>
  );
}

function PartnerCard({ partner, highlight = false }) {
  const body = (
    <>
      <PartnerLogo partner={partner} className={highlight ? 'h-20' : 'h-14'} />
      <p className={`mt-3 text-[10px] font-semibold uppercase tracking-[0.14em] ${highlight ? 'text-amber-700' : 'text-slate-500'}`}>{partner.designation}</p>
      <p className={`mt-0.5 text-sm font-semibold leading-snug ${partner.name ? 'text-slate-900' : 'text-slate-400'}`}>{partnerName(partner)}</p>
    </>
  );
  const cls = `flex h-full flex-col items-center p-4 text-center ${highlight ? 'ring-1 ring-amber-200' : ''}`;
  return partner.url
    ? <a href={partner.url} target="_blank" rel="noopener noreferrer" className="block h-full"><Card className={`${cls} transition hover:shadow-md`}>{body}</Card></a>
    : <Card className={cls}>{body}</Card>;
}

/** League-wide (not per category): organisers first and set apart, then sponsors by designation. */
export default function Sponsors() {
  const sponsors = sortedSponsors();
  return (
    <div>
      <h1 className="text-lg font-bold">Sponsors &amp; organisers</h1>
      <p className="mt-0.5 text-sm text-slate-500">{BRAND.name} · Season {BRAND.season}</p>

      {ORGANISERS.length > 0 && (
        <>
          <SectionTitle>Organised by</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {ORGANISERS.map((o) => (
              <Card key={o.id} className="flex items-center gap-4 border-l-4 border-l-brand p-4">
                <div className="w-28 shrink-0"><PartnerLogo partner={o} className="h-14" /></div>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand">{o.designation}</p>
                  <p className="text-base font-bold leading-snug">{partnerName(o)}</p>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {sponsors.length > 0 && (
        <>
          <SectionTitle>Sponsors</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {sponsors.map((s) => (
              <div key={s.id} className={s.designation === 'Title Sponsor' ? 'col-span-2' : ''}>
                <PartnerCard partner={s} highlight={s.designation === 'Title Sponsor'} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
