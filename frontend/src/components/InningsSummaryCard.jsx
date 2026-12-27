import { mapPlayerName, mapTeamDisplay } from "../lib/internationalTeams.js";
import { DocumentIcon } from "./Icons.jsx";

/**
 * Grounded Innings Summary computed deterministically from real match state.
 * Requires zero extra AI calls so it works even during Gemini quota exhaustion.
 */
export default function InningsSummaryCard({ matchState }) {
  const score = matchState?.score;
  const batting = matchState?.battingScorecard || [];
  const bowling = matchState?.bowlingScorecard || [];

  if (!score) return null;

  const team = mapTeamDisplay(score.battingTeamShortName, score.battingTeamName);
  const topBatter =
    batting.length > 0 ? [...batting].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0] : null;
  const topBowler =
    bowling.length > 0
      ? [...bowling].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0]
      : null;

  const topBatterName = topBatter ? mapPlayerName(topBatter.id, topBatter.name) : "";
  const topBowlerName = topBowler ? mapPlayerName(topBowler.id, topBowler.name) : "";

  const totalFours = batting.reduce((sum, b) => sum + (b.fours || 0), 0);
  const totalSixes = batting.reduce((sum, b) => sum + (b.sixes || 0), 0);

  const highlights = [
    `${team.name} stand at ${score.runs}/${score.wickets} after ${score.overs} overs (CRR ${score.runRate}).`,
    totalFours + totalSixes > 0
      ? `${totalFours} four${totalFours === 1 ? "" : "s"} and ${totalSixes} six${totalSixes === 1 ? "" : "es"} recorded so far.`
      : "No boundaries scored yet in this innings.",
    score.target != null
      ? `Chasing ${score.target}: ${score.runsNeeded} needed from ${score.ballsRemaining} ball${score.ballsRemaining === 1 ? "" : "s"}.`
      : `Extras conceded: ${score.extras?.total ?? 0} (Wd ${score.extras?.wides ?? 0}, Nb ${score.extras?.noBalls ?? 0}).`,
  ];

  return (
    <article className="card dash-card p3-card summary-card" aria-label="Innings summary">
      <div className="p3-card-header">
        <h3 className="table-title heading-with-icon" style={{ margin: 0 }}>
          <DocumentIcon size={17} className="heading-icon is-purple-icon" />
          <span>Innings Summary</span>
        </h3>
        <span className="format-badge">Verified stats</span>
      </div>

      <ul className="summary-highlights">
        {highlights.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <div className="summary-performers">
        <div className="perf-chip">
          <span className="profile-label">Top Batter</span>
          <strong>
            {topBatter ? `${topBatterName} (${topBatter.runs} off ${topBatter.balls})` : "—"}
          </strong>
        </div>
        <div className="perf-chip">
          <span className="profile-label">Top Bowler</span>
          <strong>
            {topBowler ? `${topBowlerName} (${topBowler.wickets}/${topBowler.runsConceded})` : "—"}
          </strong>
        </div>
      </div>
    </article>
  );
}
