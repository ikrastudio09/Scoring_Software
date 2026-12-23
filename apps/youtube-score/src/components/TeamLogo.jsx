import { memo, useState } from 'react';

/** Team logo, never stretched (object-fit: contain). No logo / broken URL → short-name monogram. */
function TeamLogo({ team }) {
  const [failed, setFailed] = useState(false);
  if (team?.logoUrl && !failed) {
    return (
      <span className="logo">
        <img src={team.logoUrl} alt="" onError={() => setFailed(true)} />
      </span>
    );
  }
  return <span className="logo logo-monogram">{(team?.shortName || team?.name || '?').slice(0, 4)}</span>;
}

export default memo(TeamLogo);
