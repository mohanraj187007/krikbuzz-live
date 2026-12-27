import { useState } from "react";
import stadiumImg from "../assets/cricket-arena-hero.jpg";
import { DEMO_VIDEOS, FALLBACK_HERO_IMG } from "../lib/editorialContent.js";
import { mapDeliveryDisplayText, mapPlayerName, SIMULATED_VENUE } from "../lib/internationalTeams.js";
import { getAvatarTone, getInitials, SparkleIcon } from "./Icons.jsx";
import TeamBadge from "./TeamBadge.jsx";
import VideoPlayerModal from "./VideoPlayerModal.jsx";

const SIMULATED_SQUADS = {
  IND: [
    { name: "R. Sharma", role: "Batter (C)" },
    { name: "I. Kishan", role: "Wicketkeeper" },
    { name: "S. Yadav", role: "Batter" },
    { name: "T. Varma", role: "Batter" },
    { name: "H. Pandya", role: "All-rounder" },
    { name: "R. Singh", role: "Batter" },
    { name: "A. Patel", role: "All-rounder" },
    { name: "A. Singh", role: "Bowler" },
    { name: "K. Yadav", role: "Bowler" },
    { name: "J. Bumrah", role: "Bowler" },
    { name: "M. Siraj", role: "Bowler" },
  ],
  AUS: [
    { name: "T. Head", role: "Batter" },
    { name: "M. Marsh", role: "Batter (C)" },
    { name: "S. Smith", role: "Batter" },
    { name: "G. Maxwell", role: "All-rounder" },
    { name: "M. Stoinis", role: "All-rounder" },
    { name: "J. Inglis", role: "Wicketkeeper" },
    { name: "C. Green", role: "All-rounder" },
    { name: "M. Starc", role: "Bowler" },
    { name: "A. Zampa", role: "Bowler" },
    { name: "P. Cummins", role: "Bowler" },
    { name: "T. David", role: "Batter" },
  ],
};

export default function MatchExperienceSections({ matchState, feed = [] }) {
  const [activeVideo, setActiveVideo] = useState(null);
  const featuredPreview = DEMO_VIDEOS[0];

  const keyMoments = feed
    .filter((b) => b.isWicket || b.totalRuns >= 4)
    .slice(0, 6);

  const score = matchState?.score;
  const topBatter =
    (matchState?.battingScorecard || []).length > 0
      ? [...matchState.battingScorecard].sort((a, b) => b.runs - a.runs)[0]
      : null;
  const topBowler =
    (matchState?.bowlingScorecard || []).length > 0
      ? [...matchState.bowlingScorecard].sort((a, b) => b.wickets - a.wickets)[0]
      : null;

  return (
    <div className="match-experience-stack">
      {/* Match Preview Video & Stadium Venue */}
      <div className="exp-two-col">
        <article className="card dash-card video-preview-card" aria-label="Match preview video">
          <div className="p3-card-header">
            <h3 className="table-title" style={{ margin: 0 }}>
              Match Preview Video
            </h3>
            <span className="status-pill status-pill--sim">
              {featuredPreview.duration ? `${featuredPreview.duration} · ` : ""}PREVIEW
            </span>
          </div>

          <div className="video-thumb-wrap">
            <img
              src={featuredPreview.thumb}
              alt={featuredPreview.alt || "IND vs AUS match preview"}
              className="video-thumb-img"
              width="1600"
              height="900"
              loading="lazy"
              decoding="async"
              onError={(e) => {
                if (e.currentTarget.dataset.fb) return;
                e.currentTarget.dataset.fb = "1";
                e.currentTarget.src = FALLBACK_HERO_IMG;
              }}
            />
            <div className="video-thumb-overlay">
              <button
                type="button"
                className="video-play-btn"
                onClick={() => setActiveVideo(featuredPreview)}
                aria-label={`Play ${featuredPreview.title}`}
              >
                ▶
              </button>
              <strong className="video-thumb-title">{featuredPreview.title}</strong>
            </div>
          </div>
          <p className="video-inline-desc">{featuredPreview.description}</p>
        </article>

        <article className="card dash-card venue-card" aria-label="Stadium and venue information">
          <div className="p3-card-header">
            <h3 className="table-title" style={{ margin: 0 }}>
              Stadium &amp; Venue
            </h3>
            <span className="status-pill status-pill--sim">SIMULATED</span>
          </div>
          <div className="venue-hero">
            <img
              src={stadiumImg}
              alt=""
              className="venue-hero-img"
              width="1600"
              height="900"
              decoding="async"
              aria-hidden="true"
            />
            <div className="venue-hero-caption">
              <strong>{SIMULATED_VENUE}</strong>
              <span>Mumbai, India</span>
            </div>
          </div>
          <ul className="venue-facts">
            <li>
              <strong>Pitch (Simulated):</strong> Balanced hard surface assisting pace early and stroke play under lights.
            </li>
            <li>
              <strong>Format:</strong> International T20 (20 overs per innings, simulated engine).
            </li>
          </ul>
        </article>
      </div>

      {/* Highlights Timeline & Grounded AI Pre-Match Preview */}
      <div className="exp-two-col">
        <article className="card dash-card" aria-label="Match highlights timeline">
          <div className="p3-card-header">
            <h3 className="table-title" style={{ margin: 0 }}>
              Interactive Highlights Timeline
            </h3>
            <span className="status-pill status-pill--sim">FROM SIMULATED BALLS</span>
          </div>
          {keyMoments.length === 0 ? (
            <p className="dash-sub" style={{ marginTop: 10 }}>
              Boundaries and wickets will appear here as deliveries stream in.
            </p>
          ) : (
            <ul className="highlights-list">
              {keyMoments.map((m) => (
                <li key={m.seq} className="highlight-item">
                  <span
                    className={`ball-chip ${
                      m.isWicket ? "ball-chip--wicket" : m.totalRuns === 6 ? "ball-chip--six" : "ball-chip--four"
                    }`}
                  >
                    {m.label}
                  </span>
                  <div>
                    <strong>Over {m.overDisplay}</strong>
                    <p>{mapDeliveryDisplayText(m.description)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="card dash-card" aria-label="AI Match Preview">
          <div className="p3-card-header">
            <h3 className="table-title heading-with-icon" style={{ margin: 0 }}>
              <SparkleIcon size={17} className="heading-icon is-cyan-icon" />
              <span>AI Match Preview</span>
            </h3>
            <span className="format-badge">Grounded Facts</span>
          </div>
          <ul className="summary-highlights">
            <li>
              <strong>Current Match Factor:</strong>{" "}
              {score
                ? `CRR is ${score.runRate} at ${score.runs}/${score.wickets} (${score.overs} ov).`
                : "Awaiting live telemetry."}
            </li>
            <li>
              <strong>Key Batter:</strong>{" "}
              {topBatter
                ? `${mapPlayerName(topBatter.id, topBatter.name)} (${topBatter.runs} off ${topBatter.balls})`
                : "Will update once batting starts."}
            </li>
            <li>
              <strong>Key Bowler:</strong>{" "}
              {topBowler
                ? `${mapPlayerName(topBowler.id, topBowler.name)} (${topBowler.wickets}/${topBowler.runsConceded})`
                : "Will update once bowling starts."}
            </li>
            <li>
              <strong>Historical Head-to-Head:</strong> Not loaded in this simulated demo (no fabricated records displayed).
            </li>
          </ul>
        </article>
      </div>

      {/* Simulated Playing XI Squads */}
      <div className="exp-two-col">
        {["IND", "AUS"].map((code) => (
          <article key={code} className="card dash-card" aria-label={`${code} playing XI`}>
            <div className="p3-card-header">
              <h3 className="table-title table-title--with-badge" style={{ margin: 0 }}>
                <TeamBadge teamCode={code} size={24} />
                <span>{code === "IND" ? "India" : "Australia"} — Playing XI</span>
              </h3>
              <span className="status-pill status-pill--sim">SIMULATED XI</span>
            </div>
            <ul className="squad-grid">
              {SIMULATED_SQUADS[code].map((p) => (
                <li key={p.name} className="squad-item">
                  <span className={`player-avatar ${getAvatarTone(p.name)}`} aria-hidden="true">
                    {getInitials(p.name)}
                  </span>
                  <div>
                    <strong>{p.name}</strong>
                    <span>{p.role}</span>
                  </div>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <VideoPlayerModal video={activeVideo} onClose={() => setActiveVideo(null)} />
    </div>
  );
}
