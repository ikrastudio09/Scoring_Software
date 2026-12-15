const IST_TIME_ZONE = 'Asia/Kolkata';

export const fmtDate = (d) => (d ? new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: IST_TIME_ZONE }).format(new Date(d)) : 'TBC');
export const fmtTime = (d) => (d ? `${new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: IST_TIME_ZONE }).format(new Date(d))} IST` : '');
export const fmtDateTime = (d) => (d ? `${fmtDate(d)} · ${fmtTime(d)}` : 'Date TBC');
export const dayKey = (d) => {
  if (!d) return 'TBC';
  const parts = new Intl.DateTimeFormat('en-CA', {
    day: '2-digit',
    month: '2-digit',
    timeZone: IST_TIME_ZONE,
    year: 'numeric',
  }).formatToParts(new Date(d));
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};
export const num = (v, digits = 2) => (v === null || v === undefined ? '-' : Number(v).toFixed(digits));

export const STAGE_LABEL = {
  league: 'League', qualifier: 'Qualifier', eliminator: 'Eliminator', quarter_final: 'Quarter-final', semi_final: 'Semi-final', final: 'Final',
};

export const IN_PLAY = ['LIVE', 'INNINGS_BREAK', 'SECOND_INNINGS'];
export const isLive = (status) => IN_PLAY.includes(status);
