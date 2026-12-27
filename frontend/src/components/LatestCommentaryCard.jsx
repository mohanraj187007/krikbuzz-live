import { mapDeliveryDisplayText } from "../lib/internationalTeams.js";
import { SparkleIcon } from "./Icons.jsx";

/**
 * Displays the latest AI commentary items from existing feed/WS state.
 * Makes zero additional API or Gemini requests.
 */
export default function LatestCommentaryCard({ feed = [], commentaryBySeq = {} }) {
  const entries = feed
    .map((ball) => {
      const comm = commentaryBySeq[ball.seq];
      if (!comm || comm.status !== "completed" || !comm.text) return null;
      return {
        seq: ball.seq,
        innings: ball.innings,
        overDisplay: ball.overDisplay,
        label: ball.label,
        isWicket: ball.isWicket,
        isBoundary: ball.isBoundary,
        description: ball.description,
        text: comm.text,
      };
    })
    .filter(Boolean)
    .slice(0, 3);

  const hasUnavailable = feed.some(
    (ball) =>
      commentaryBySeq[ball.seq]?.status === "unavailable" ||
      commentaryBySeq[ball.seq]?.status === "failed"
  );

  return (
    <article className="card dash-card p3-card commentary-side-card" aria-label="Latest AI commentary">
      <div className="p3-card-header">
        <h3 className="table-title heading-with-icon" style={{ margin: 0 }}>
          <SparkleIcon size={17} className="heading-icon" />
          <span>Latest AI Commentary</span>
        </h3>
        <span className="format-badge">AI</span>
      </div>

      {entries.length === 0 ? (
        <p className="dash-sub" style={{ marginTop: 12 }}>
          {hasUnavailable
            ? "AI commentary is temporarily unavailable (quota or service pause). Live factual ball updates continue below."
            : "Waiting for the next AI commentary line from live deliveries."}
        </p>
      ) : (
        <ul className="ai-comm-list">
          {entries.map((item) => (
            <li key={item.seq} className="ai-comm-item">
              <div className="ai-comm-meta">
                <span className="ai-comm-over">
                  Inn {item.innings} · Over {item.overDisplay}
                </span>
                <span
                  className={`mini-result-tag ${
                    item.isWicket ? "is-wicket" : item.isBoundary ? "is-boundary" : ""
                  }`}
                >
                  {item.isWicket ? "Wicket" : item.label}
                </span>
              </div>
              <p className="ai-comm-text">{mapDeliveryDisplayText(item.text)}</p>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
