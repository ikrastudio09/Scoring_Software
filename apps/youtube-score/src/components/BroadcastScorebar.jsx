import { memo } from 'react';
import TeamPanel from './TeamPanel.jsx';
import BatsmanPanel from './BatsmanPanel.jsx';
import ScorePanel from './ScorePanel.jsx';
import BowlingPanel from './BowlingPanel.jsx';
import MatchEventBanner, { StatePanel } from './MatchEventBanner.jsx';
import BrandTicker from './BrandTicker.jsx';

const LOGO = `${import.meta.env.BASE_URL}brand/mpl-logo-128.webp`;

/** The small tournament tab above the score panel. */
function Tab({ match }) {
  const parts = ['MAHESHWARI PREMIER LEAGUE', 'SEASON 21'];
  if (match?.category?.name) parts.push(match.category.name.toUpperCase());
  if (match?.number) parts.push(match.stage && match.stage !== 'league' ? match.stage.toUpperCase() : `MATCH ${match.number}`);
  return (
    <div className="tab">
      <img src={LOGO} alt="" />
      <span>{parts.join('  ·  ')}</span>
    </div>
  );
}

/** Before the first ball: both teams, the toss. */
function PreMatch({ view }) {
  const { teams, match } = view;
  const a = teams[match.teamA];
  const b = teams[match.teamB];
  const toss = match.toss ? `${teams[match.toss.winner]?.name || ''} won the toss and chose to ${match.toss.decision}` : 'Match starts soon';
  return (
    <div className="bar">
      <TeamPanel team={a} side="left" />
      <div className="panel prematch">
        <span className="pm-teams">{a?.name || ''} <i>vs</i> {b?.name || ''}</span>
        <span className="pm-toss">{toss.toUpperCase()}</span>
      </div>
      <TeamPanel team={b} side="right" />
    </div>
  );
}

/** Sections A–E. The score panel is never covered; events play in section D only. */
function BroadcastScorebar({ view, event }) {
  const c = view.current;
  // The ticker sits in the same slot (last child of .board) in both layouts, so React keeps the same
  // element when the match starts and its animation is never restarted.
  if (!c) return <div className="board"><Tab match={view.match} /><PreMatch view={view} /><BrandTicker /></div>;
  const { teams } = view;
  const done = view.state === 'COMPLETED';
  const innBreak = view.state === 'INNINGS_BREAK';

  let resting;
  if (done && view.result) {
    resting = <StatePanel kind="result" title={view.result.type === 'win' ? 'MATCH WON' : 'RESULT'} text={view.result.text} />;
  } else if (innBreak) {
    resting = (
      <StatePanel kind="break" title="INNINGS BREAK"
        text={view.superOver && c.target !== null ? 'SCORES LEVEL · SUPER OVER NEXT' : `TARGET ${c.runs + 1}`} />
    );
  } else {
    resting = <BowlingPanel bowler={c.bowler} over={c.thisOver} />;
  }

  return (
    <div className="board">
      <Tab match={view.match} />
      <div className="bar">
        <TeamPanel team={teams[c.battingTeam]} side="left" />
        <BatsmanPanel striker={c.striker} nonStriker={c.nonStriker} />
        <ScorePanel c={c} team={teams[c.battingTeam]} freeHit={c.freeHit && !done} ballsPerOver={view.rules?.ballsPerOver} />
        <div className="panel events">
          {resting}
          <MatchEventBanner event={event} lastWicket={c.lastWicket} />
        </div>
        <TeamPanel team={teams[c.bowlingTeam]} side="right" />
      </div>
      <BrandTicker />
    </div>
  );
}

export default memo(BroadcastScorebar);

/** Shown only when the URL names a match that does not exist (visible in the OBS preview). */
export function MatchNotFound() {
  return (
    <div className="board">
      <div className="bar">
        <div className="panel notfound">
          <span className="state-title">MATCH NOT FOUND</span>
          <span className="state-text">Check the matchId in the browser source URL</span>
        </div>
      </div>
    </div>
  );
}
