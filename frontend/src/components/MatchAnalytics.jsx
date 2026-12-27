import { useMemo } from "react";
import { AnalyticsIcon } from "./Icons.jsx";

/**
 * Pure-SVG responsive analytics charts derived strictly from real match deliveries.
 * No random statistics or unmodeled win probability.
 */
export default function MatchAnalytics({ feed = [], matchState }) {
  const activeInnings = matchState?.currentInnings ?? 1;

  const { overData, progression, boundaries, wickets } = useMemo(() => {
    const inningsBalls = [...feed]
      .filter((b) => b.innings === activeInnings && b.cycleId === matchState?.cycleId)
      .sort((a, b) => a.seq - b.seq);

    const byOver = new Map();
    const prog = [];
    const wk = [];
    let fours = 0;
    let sixes = 0;
    let dots = 0;
    let singles = 0;

    for (const ball of inningsBalls) {
      const overNum = (ball.overNumber ?? 0) + 1;
      const cur = byOver.get(overNum) || { over: overNum, runs: 0, wickets: 0 };
      cur.runs += Number(ball.totalRuns || 0);
      if (ball.isWicket) {
        cur.wickets += 1;
        wk.push({ overDisplay: ball.overDisplay, seq: ball.seq });
      }
      byOver.set(overNum, cur);

      if (ball.batterRuns === 4) fours += 1;
      else if (ball.batterRuns === 6) sixes += 1;
      else if (ball.isLegalBall && ball.totalRuns === 0) dots += 1;
      else singles += 1;

      prog.push({
        seq: ball.seq,
        runs: ball.state?.score?.runs ?? prog[prog.length - 1]?.runs ?? 0,
      });
    }

    return {
      overData: [...byOver.values()].sort((a, b) => a.over - b.over),
      progression: prog,
      boundaries: { fours, sixes, dots, singles },
      wickets: wk,
    };
  }, [feed, activeInnings, matchState?.cycleId]);

  const maxOverRuns = Math.max(6, ...overData.map((d) => d.runs));
  const maxProgRuns = Math.max(10, ...progression.map((p) => p.runs));

  const linePoints =
    progression.length > 1
      ? progression
          .map((p, idx) => {
            const x = (idx / (progression.length - 1)) * 280 + 10;
            const y = 110 - (p.runs / maxProgRuns) * 92;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(" ")
      : "";

  return (
    <section id="analytics" className="analytics-section scroll-anchor" aria-label="Match analytics">
      <div className="section-heading-row">
        <h2 className="section-title heading-with-icon">
          <AnalyticsIcon size={20} className="heading-icon" />
          <span>Match Analytics</span>
        </h2>
        <span className="format-badge">Innings {activeInnings} · Recent window</span>
      </div>

      <div className="analytics-grid">
        {/* Over-by-over runs bar chart */}
        <article className="card dash-card chart-card">
          <h3 className="table-title">Over-by-Over Runs</h3>
          {overData.length === 0 ? (
            <p className="dash-sub">Waiting for deliveries to chart.</p>
          ) : (
            <svg viewBox="0 0 300 130" className="chart-svg" role="img" aria-label="Over-by-over runs bar chart">
              <line x1="12" y1="108" x2="292" y2="108" stroke="var(--border-strong)" strokeWidth="1" />
              {overData.map((d, i) => {
                const slot = 276 / Math.max(1, overData.length);
                const bw = Math.max(10, Math.min(34, slot * 0.62));
                const bh = Math.max(4, (d.runs / maxOverRuns) * 86);
                const x = 14 + i * slot + (slot - bw) / 2;
                const y = 108 - bh;
                return (
                  <g key={d.over}>
                    <rect
                      x={x}
                      y={y}
                      width={bw}
                      height={bh}
                      rx="4"
                      fill={d.wickets > 0 ? "#ef4444" : "#2563eb"}
                    />
                    <text x={x + bw / 2} y={y - 4} textAnchor="middle" fill="var(--text)" fontSize="9" fontWeight="700">
                      {d.runs}
                    </text>
                    <text x={x + bw / 2} y="122" textAnchor="middle" fill="var(--text-muted)" fontSize="9">
                      O{d.over}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </article>

        {/* Score progression line chart */}
        <article className="card dash-card chart-card">
          <h3 className="table-title">Score Progression</h3>
          {progression.length < 2 ? (
            <p className="dash-sub">At least 2 deliveries needed for progression curve.</p>
          ) : (
            <svg viewBox="0 0 300 130" className="chart-svg" role="img" aria-label="Score progression line chart">
              <line x1="10" y1="110" x2="290" y2="110" stroke="var(--border-strong)" strokeWidth="1" />
              <polyline
                fill="none"
                stroke="#22d3ee"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={linePoints}
              />
              <text x="12" y="16" fill="var(--text-muted)" fontSize="9">
                Max {maxProgRuns} runs
              </text>
            </svg>
          )}
        </article>

        {/* Boundary & Wicket Summary */}
        <article className="card dash-card chart-card">
          <h3 className="table-title">Boundary &amp; Wicket Summary</h3>
          <div className="metric-tiles">
            <div className="metric-tile">
              <span className="metric-tile-val is-blue">{boundaries.fours}</span>
              <span className="metric-tile-lbl">Fours</span>
            </div>
            <div className="metric-tile">
              <span className="metric-tile-val is-purple">{boundaries.sixes}</span>
              <span className="metric-tile-lbl">Sixes</span>
            </div>
            <div className="metric-tile">
              <span className="metric-tile-val">{boundaries.dots}</span>
              <span className="metric-tile-lbl">Dot balls</span>
            </div>
            <div className="metric-tile">
              <span className="metric-tile-val is-red">{wickets.length}</span>
              <span className="metric-tile-lbl">Wickets</span>
            </div>
          </div>
          {wickets.length > 0 && (
            <p className="dash-sub" style={{ marginTop: 10, fontSize: "0.78rem" }}>
              Fall of wickets (recent): {wickets.map((w) => w.overDisplay).join(", ")}
            </p>
          )}
        </article>
      </div>
    </section>
  );
}
