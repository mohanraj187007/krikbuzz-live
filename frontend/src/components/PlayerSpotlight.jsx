import { mapPlayerName, mapTeamDisplay } from "../lib/internationalTeams.js";
import { getAvatarTone, getInitials } from "./Icons.jsx";
import TeamBadge from "./TeamBadge.jsx";

export default function PlayerSpotlight({ matchState }) {
  const batters = matchState?.currentBatters || [];
  const bowler = matchState?.currentBowler || null;
  const battingTeam = mapTeamDisplay(matchState?.score?.battingTeamShortName);
  const bowlingTeam = mapTeamDisplay(matchState?.score?.bowlingTeamShortName);

  if (batters.length === 0 && !bowler) {
    return null;
  }

  return (
    <section className="spotlight-grid" aria-label="Live player spotlight">
      {batters.map((b) => {
        const displayName = mapPlayerName(b.id, b.name);
        return (
          <article
            key={b.id}
            className={`card spotlight-card ${b.onStrike ? "is-striker" : ""}`}
          >
            <div className="spotlight-head">
              <span
                className={`player-avatar player-avatar--lg ${getAvatarTone(displayName)}`}
                aria-hidden="true"
              >
                {getInitials(displayName)}
              </span>
              <div className="spotlight-meta">
                <div className="spotlight-name-row">
                  <strong className="spotlight-name">{displayName}</strong>
                  <TeamBadge teamCode={battingTeam.code} size={20} />
                </div>
                <span className="spotlight-role">
                  {b.onStrike ? "Striker *" : "Non-striker"} · {battingTeam.code}
                </span>
              </div>
            </div>

            <div className="spotlight-stats">
              <div>
                <span className="spot-stat-val">
                  {b.runs}
                  <small>({b.balls})</small>
                </span>
                <span className="spot-stat-lbl">Runs</span>
              </div>
              <div>
                <span className="spot-stat-val">{b.fours}</span>
                <span className="spot-stat-lbl">4s</span>
              </div>
              <div>
                <span className="spot-stat-val">{b.sixes}</span>
                <span className="spot-stat-lbl">6s</span>
              </div>
              <div>
                <span className="spot-stat-val">{b.strikeRate}</span>
                <span className="spot-stat-lbl">SR</span>
              </div>
            </div>
          </article>
        );
      })}

      {bowler && (() => {
        const bowlerName = mapPlayerName(bowler.id, bowler.name);
        return (
          <article className="card spotlight-card is-bowler">
            <div className="spotlight-head">
              <span
                className={`player-avatar player-avatar--lg player-avatar--bowler ${getAvatarTone(bowlerName)}`}
                aria-hidden="true"
              >
                {getInitials(bowlerName)}
              </span>
              <div className="spotlight-meta">
                <div className="spotlight-name-row">
                  <strong className="spotlight-name">{bowlerName}</strong>
                  <TeamBadge teamCode={bowlingTeam.code} size={20} />
                </div>
                <span className="spotlight-role">Current Bowler · {bowlingTeam.code}</span>
              </div>
            </div>

            <div className="spotlight-stats">
              <div>
                <span className="spot-stat-val">
                  {bowler.wickets}/{bowler.runsConceded}
                </span>
                <span className="spot-stat-lbl">Figures</span>
              </div>
              <div>
                <span className="spot-stat-val">{bowler.overs}</span>
                <span className="spot-stat-lbl">Overs</span>
              </div>
              <div>
                <span className="spot-stat-val">{bowler.wides + bowler.noBalls}</span>
                <span className="spot-stat-lbl">Extras</span>
              </div>
              <div>
                <span className="spot-stat-val">{bowler.economy}</span>
                <span className="spot-stat-lbl">Econ</span>
              </div>
            </div>
          </article>
        );
      })()}
    </section>
  );
}
