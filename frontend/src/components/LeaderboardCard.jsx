import { useAuth } from "../context/AuthContext.jsx";
import { getAvatarTone, getInitials, TrophyIcon } from "./Icons.jsx";

export default function LeaderboardCard({ leaderboard }) {
  const { user } = useAuth();
  const entries = leaderboard?.entries || [];

  return (
    <article className="card dash-card p3-card" aria-label="Live leaderboard">
      <div className="p3-card-header">
        <h3 className="table-title heading-with-icon" style={{ margin: 0 }}>
          <TrophyIcon size={17} className="heading-icon" />
          <span>Leaderboard</span>
        </h3>
        <span className="format-badge">
          Cycle {leaderboard?.cycleNumber ?? "—"}
        </span>
      </div>

      <p className="dash-sub" style={{ marginTop: 6 }}>
        Current cycle rankings from settled prediction points.
      </p>

      {entries.length === 0 ? (
        <p className="dash-sub" style={{ marginTop: 14 }}>
          No settled predictions in this cycle yet.
        </p>
      ) : (
        <div className="table-scroll" style={{ marginTop: 10 }}>
          <table className="stats-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Fan</th>
                <th scope="col" className="num">Exact</th>
                <th scope="col" className="num">Pts</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const isMe = entry.userId === user?.id;
                return (
                  <tr key={entry.userId} className={isMe ? "is-active-row" : ""}>
                    <td className="strong">{entry.rank}</td>
                    <td>
                      <div className="player-row-cell">
                        <span
                          className={`user-avatar ${getAvatarTone(entry.name || entry.userId)}`}
                          aria-hidden="true"
                        >
                          {getInitials(entry.name)}
                        </span>
                        <span>
                          {entry.name}
                          {isMe ? " (you)" : ""}
                        </span>
                      </div>
                    </td>
                    <td className="num">{entry.correctPredictions}</td>
                    <td className="num strong">{entry.totalPoints}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}
