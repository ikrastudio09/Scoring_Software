import { memo } from 'react';
import TeamLogo from './TeamLogo.jsx';

/** Sections A and E: a team's identity in its own colour. side = 'left' | 'right'. */
function TeamPanel({ team, side }) {
  return (
    <div className={`panel team team-${side}`} style={{ '--team': team?.color || '#334155' }}>
      <TeamLogo team={team} />
      <span className="team-short">{team?.shortName || team?.name || ''}</span>
    </div>
  );
}

export default memo(TeamPanel);
