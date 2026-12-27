import { INTERNATIONAL_NATIONS } from "../lib/globalCricketCatalog.js";
import { GlobeIcon } from "./Icons.jsx";
import TeamBadge from "./TeamBadge.jsx";

export default function InternationalTeams() {
  return (
    <section id="teams" className="teams-section scroll-anchor" aria-label="International teams directory">
      <div className="section-heading-row">
        <h2 className="section-title heading-with-icon">
          <GlobeIcon size={20} className="heading-icon" />
          <span>International Teams</span>
        </h2>
        <span className="format-badge">10 Nations</span>
      </div>

      <div className="teams-grid">
        {INTERNATIONAL_NATIONS.map((team) => (
          <article key={team.code} className="card team-dir-card">
            <div className="team-dir-head">
              <TeamBadge teamCode={team.code} size={32} />
              <div>
                <strong className="team-dir-name">{team.name}</strong>
                <span className="team-dir-region">
                  {team.code} · {team.region}
                </span>
              </div>
            </div>
            <span className={`team-dir-status ${team.live ? "is-live" : ""}`}>
              {team.live ? "Simulated fixture live" : "No active fixture"}
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}
