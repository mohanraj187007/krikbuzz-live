import { useEffect, useRef, useState } from "react";
import stadiumImg from "../assets/cricket-arena-hero.jpg";
import { useAuth } from "../context/AuthContext.jsx";
import { useLiveMatch } from "../hooks/useLiveMatch.js";
import { api } from "../lib/api.js";
import {
  mapDeliveryDisplayText,
  mapPlayerName,
  mapTeamDisplay,
  SIMULATED_FORMAT,
  SIMULATED_VENUE,
} from "../lib/internationalTeams.js";
import AskMatchCard from "./AskMatchCard.jsx";
import ChatCard from "./ChatCard.jsx";
import { getAvatarTone, getInitials } from "./Icons.jsx";
import InningsSummaryCard from "./InningsSummaryCard.jsx";
import InternationalTeams from "./InternationalTeams.jsx";
import LatestCommentaryCard from "./LatestCommentaryCard.jsx";
import LeaderboardCard from "./LeaderboardCard.jsx";
import MatchAnalytics from "./MatchAnalytics.jsx";
import MatchExperienceSections from "./MatchExperienceSections.jsx";
import PlayerSpotlight from "./PlayerSpotlight.jsx";
import PredictionsCard from "./PredictionsCard.jsx";
import TeamBadge from "./TeamBadge.jsx";

const STATUS_LABELS = {
  connecting: "Connecting",
  live: "Live",
  reconnecting: "Reconnecting",
  offline: "Offline",
};

function chipClass(ball) {
  if (ball.isWicket) return "ball-chip ball-chip--wicket";
  if (ball.totalRuns === 6 || ball.label === "6") return "ball-chip ball-chip--six";
  if (ball.totalRuns === 4 || ball.label === "4" || ball.isBoundary) return "ball-chip ball-chip--four";
  if (ball.extraType && ball.extraType !== "none") return "ball-chip ball-chip--extra";
  if (ball.totalRuns === 0) return "ball-chip ball-chip--dot";
  return "ball-chip";
}

export default function MatchCentre({ matchId = "demo", notifEnabled = false, liveMatchData = null }) {
  const { token, user, clearSession } = useAuth();
  const internalLiveMatch = useLiveMatch(liveMatchData ? null : matchId);
  const {
    matchState,
    feed,
    commentaryBySeq,
    chatMessages,
    mergeChatMessage,
    prependChatMessages,
    leaderboard,
    predictionSignal,
    loading,
    error,
    connectionStatus,
    reconnectAttempt,
  } = liveMatchData || internalLiveMatch;

  const [simulating, setSimulating] = useState(false);
  const [simError, setSimError] = useState("");
  const lastNotifiedWicketSeqRef = useRef(0);

  // Deduplicated browser notifications for real wicket events.
  useEffect(() => {
    if (!notifEnabled || feed.length === 0) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (window.Notification.permission !== "granted") return;

    const latest = feed[0];
    if (latest?.isWicket && latest.seq > lastNotifiedWicketSeqRef.current) {
      lastNotifiedWicketSeqRef.current = latest.seq;
      new window.Notification("WICKET! — Krikbuzz Live", {
        body: mapDeliveryDisplayText(latest.description),
        tag: `krikbuzz-wicket-${latest.seq}`,
      });
    }
  }, [feed, notifEnabled]);

  async function handleSimulateNextBall() {
    setSimError("");
    setSimulating(true);
    try {
      await api.simulateBall(matchId, token);
    } catch (err) {
      if (err.status === 401) {
        clearSession(err.message || "Your session expired. Please sign in again.");
        return;
      }
      setSimError(err.message || "Could not simulate next delivery.");
    } finally {
      setSimulating(false);
    }
  }

  if (loading) {
    return (
      <article className="card dash-card match-card" aria-busy="true">
        <div className="match-skeleton-header">
          <span className="demo-badge">SIMULATED MATCH</span>
          <span className="conn-pill conn-pill--connecting">
            <span className="conn-dot" aria-hidden="true" />
            Connecting…
          </span>
        </div>
        <p className="dash-sub" style={{ marginTop: 18 }}>
          Loading authoritative match state…
        </p>
      </article>
    );
  }

  if (error || !matchState) {
    return (
      <article className="card dash-card match-card">
        <div className="match-skeleton-header">
          <span className="demo-badge">SIMULATED MATCH</span>
          <span className="conn-pill conn-pill--offline">
            <span className="conn-dot" aria-hidden="true" />
            Offline
          </span>
        </div>
        <div className="alert" role="alert" style={{ marginTop: 16 }}>
          {error || "Match state is currently unavailable."}
        </div>
      </article>
    );
  }

  const score = matchState.score;
  const innings1 = matchState.innings1;
  const isChase = matchState.currentInnings === 2 && score?.target != null;
  const isCompleted = matchState.status === "completed";
  const lastWicketBall = feed.find((b) => b.isWicket && b.innings === matchState.currentInnings) || null;

  const team1 = mapTeamDisplay(innings1?.battingTeamShortName, innings1?.battingTeamName);
  const team2 = mapTeamDisplay(innings1?.bowlingTeamShortName, innings1?.bowlingTeamName);
  const battingTeam = mapTeamDisplay(score?.battingTeamShortName, score?.battingTeamName);
  const bowlingTeam = mapTeamDisplay(score?.bowlingTeamShortName, score?.bowlingTeamName);

  return (
    <div className="match-centre">
      <div className="match-top-grid">
        {/* Left Main Column: Live Scoreboard + Player Spotlight directly underneath */}
        <div className="match-main-stack">
        <article
          id="score"
          className="card dash-card match-card scroll-anchor"
          aria-label="Live simulated international T20 scoreboard"
        >
          <div className="match-header-banner">
            <img
              src={stadiumImg}
              alt=""
              className="match-banner-img"
              width="1600"
              height="900"
              decoding="async"
              aria-hidden="true"
            />
            <div className="match-banner-overlay" aria-hidden="true" />

            <div className="match-banner-content">
              <div className="match-top-bar">
                <div className="match-badges">
                  <span className="demo-badge">SIMULATED MATCH</span>
                  <span className="format-badge format-badge--on-dark">
                    {SIMULATED_FORMAT} · {SIMULATED_VENUE}
                  </span>
                  {score?.isFreeHit && !isCompleted && (
                    <span className="free-hit-badge">Free Hit</span>
                  )}
                </div>

                <div className="match-status-group">
                  <span className={`conn-pill conn-pill--on-dark conn-pill--${connectionStatus}`}>
                    <span className="conn-dot" aria-hidden="true" />
                    {STATUS_LABELS[connectionStatus] || connectionStatus}
                    {connectionStatus === "reconnecting" && reconnectAttempt > 0
                      ? ` (${reconnectAttempt})`
                      : ""}
                  </span>
                </div>
              </div>

              <h1 className="match-teams match-teams--on-dark">
                <span className="team-inline">
                  <TeamBadge teamCode={team1.code} size={34} />
                  <span>{team1.name}</span>
                </span>
                <span className="team-vs">vs</span>
                <span className="team-inline">
                  <TeamBadge teamCode={team2.code} size={34} />
                  <span>{team2.name}</span>
                </span>
              </h1>
            </div>
          </div>

          {isCompleted && matchState.resultText && (
            <div className="alert alert--success match-result-banner" role="status">
              {mapDeliveryDisplayText(matchState.resultText)} — next simulated match starting shortly.
            </div>
          )}

          <div className="scoreboard-hero">
            <div className="score-main">
              <span className="batting-team-code batting-team-with-badge">
                <TeamBadge teamCode={battingTeam.code} size={22} />
                <span>
                  {battingTeam.name} ({battingTeam.code}) · Innings {matchState.currentInnings}
                </span>
              </span>
              <div className="score-figures">
                <span className="score-runs-wickets">
                  {score?.runs ?? 0}/{score?.wickets ?? 0}
                </span>
                <span className="score-overs">
                  ({score?.overs ?? "0.0"} / {score?.maxOvers ?? 20} ov)
                </span>
              </div>
            </div>

            <div className="score-rates">
              <div className="rate-box">
                <span className="rate-label">CRR</span>
                <span className="rate-value">{score?.runRate ?? "0.00"}</span>
              </div>
              {isChase && (
                <>
                  <div className="rate-box">
                    <span className="rate-label">Target</span>
                    <span className="rate-value">{score.target}</span>
                  </div>
                  <div className="rate-box">
                    <span className="rate-label">RRR</span>
                    <span className="rate-value">{score.requiredRunRate ?? "—"}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {isChase && !isCompleted && (
            <p className="chase-line">
              {battingTeam.name} need <strong>{score.runsNeeded}</strong> run
              {score.runsNeeded === 1 ? "" : "s"} from <strong>{score.ballsRemaining}</strong> ball
              {score.ballsRemaining === 1 ? "" : "s"}.
              {innings1 ? (
                <span className="chase-prev">
                  {" "}
                  ({team1.code}: {innings1.runs}/{innings1.wickets} in {innings1.overs} ov)
                </span>
              ) : null}
            </p>
          )}

          {score?.extras && (
            <p className="extras-line">
              Extras: {score.extras.total} (Wd {score.extras.wides}, Nb {score.extras.noBalls}) ·
              Cycle {matchState.cycleNumber}
              {lastWicketBall ? (
                <>
                  {" "}
                  · <strong>Last Wkt:</strong> {mapDeliveryDisplayText(lastWicketBall.description)}
                </>
              ) : null}
            </p>
          )}

          <div className="recent-balls-wrap" aria-label="Recent deliveries">
            <span className="section-label">Recent</span>
            <div className="recent-balls-strip">
              {(matchState.recentBalls || []).length === 0 ? (
                <span className="dash-sub">Waiting for first ball…</span>
              ) : (
                matchState.recentBalls.map((ball) => (
                  <span
                    key={ball.seq}
                    className={chipClass(ball)}
                    title={`${ball.overDisplay}: ${ball.isWicket ? "Wicket" : ball.label}`}
                    aria-label={`Over ${ball.overDisplay}: ${
                      ball.isWicket
                        ? "Wicket"
                        : ball.extraType === "wide"
                          ? "Wide"
                          : ball.extraType === "noball"
                            ? "No ball"
                            : `${ball.totalRuns} runs`
                    }`}
                  >
                    {ball.label}
                  </span>
                ))
              )}
            </div>
          </div>

          {user?.role === "admin" && (
            <div className="admin-sim-bar">
              <button
                type="button"
                className="icon-btn icon-btn--accent"
                onClick={handleSimulateNextBall}
                disabled={simulating}
              >
                {simulating ? "Simulating…" : "Simulate next ball"}
              </button>
              {simError && (
                <span className="field-error" role="alert">
                  {simError}
                </span>
              )}
            </div>
          )}
        </article>

        {/* Player Spotlight moved directly beneath the scoreboard to eliminate blank space */}
        <PlayerSpotlight matchState={matchState} />
        </div>

        {/* Right AI Column */}
        <div className="match-side-stack">
          <LatestCommentaryCard feed={feed} commentaryBySeq={commentaryBySeq} />
          <div id="ask" className="scroll-anchor">
            <AskMatchCard matchId={matchId} currentOvers={score?.overs} />
          </div>
          <InningsSummaryCard matchState={matchState} />
        </div>
      </div>

      {/* Engagement Grid: Predictions, Leaderboard, Fan Arena */}
      <div className="engagement-grid">
        <div id="predictions" className="scroll-anchor">
          <PredictionsCard
            matchId={matchId}
            refreshSignal={predictionSignal}
            currentCycleId={matchState.cycleId}
          />
        </div>
        <div id="leaderboard" className="scroll-anchor">
          <LeaderboardCard leaderboard={leaderboard} />
        </div>
        <div id="chat" className="scroll-anchor">
          <ChatCard
            matchId={matchId}
            messages={chatMessages}
            onMessagePosted={mergeChatMessage}
            onPrependMessages={prependChatMessages}
            connectionStatus={connectionStatus}
          />
        </div>
      </div>

      {/* Professional Batting & Bowling Scorecards */}
      <div className="stats-grid">
        <article className="card dash-card table-card">
          <h3 className="table-title table-title--with-badge">
            <TeamBadge teamCode={battingTeam.code} size={22} />
            <span>Batting — {battingTeam.name}</span>
          </h3>
          <div className="table-scroll">
            <table className="stats-table">
              <thead>
                <tr>
                  <th scope="col">Batter</th>
                  <th scope="col" className="num">R</th>
                  <th scope="col" className="num">B</th>
                  <th scope="col" className="num">4s</th>
                  <th scope="col" className="num">6s</th>
                  <th scope="col" className="num">SR</th>
                </tr>
              </thead>
              <tbody>
                {(matchState.battingScorecard || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty-cell">
                      No deliveries yet.
                    </td>
                  </tr>
                ) : (
                  matchState.battingScorecard.map((b) => {
                    const batterName = mapPlayerName(b.id, b.name);
                    return (
                    <tr key={b.id} className={b.onStrike ? "is-active-row" : ""}>
                      <td>
                        <div className="player-row-cell">
                          <span
                            className={`player-avatar ${getAvatarTone(batterName)}`}
                            aria-hidden="true"
                          >
                            {getInitials(batterName)}
                          </span>
                          <div className="player-name-cell">
                            <span>
                              {batterName}
                              {b.onStrike ? " *" : ""}
                            </span>
                            <span className="player-dismissal">
                              {b.isOut
                                ? mapDeliveryDisplayText(b.dismissal)
                                : b.onStrike
                                  ? "batting"
                                  : "not out"}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="num strong">{b.runs}</td>
                      <td className="num">{b.balls}</td>
                      <td className="num">{b.fours}</td>
                      <td className="num">{b.sixes}</td>
                      <td className="num">{b.strikeRate}</td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </article>

        <article className="card dash-card table-card">
          <h3 className="table-title table-title--with-badge">
            <TeamBadge teamCode={bowlingTeam.code} size={22} />
            <span>Bowling — {bowlingTeam.name}</span>
          </h3>
          <div className="table-scroll">
            <table className="stats-table">
              <thead>
                <tr>
                  <th scope="col">Bowler</th>
                  <th scope="col" className="num">O</th>
                  <th scope="col" className="num">M</th>
                  <th scope="col" className="num">R</th>
                  <th scope="col" className="num">W</th>
                  <th scope="col" className="num">Econ</th>
                </tr>
              </thead>
              <tbody>
                {(matchState.bowlingScorecard || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty-cell">
                      No deliveries yet.
                    </td>
                  </tr>
                ) : (
                  matchState.bowlingScorecard.map((b) => {
                    const bowlerName = mapPlayerName(b.id, b.name);
                    return (
                    <tr key={b.id} className={b.isCurrent ? "is-active-row" : ""}>
                      <td>
                        <div className="player-row-cell">
                          <span
                            className={`player-avatar player-avatar--bowler ${getAvatarTone(bowlerName)}`}
                            aria-hidden="true"
                          >
                            {getInitials(bowlerName)}
                          </span>
                          <span>
                            {bowlerName}
                            {b.isCurrent ? " *" : ""}
                          </span>
                        </div>
                      </td>
                      <td className="num">{b.overs}</td>
                      <td className="num">{b.maidens ?? 0}</td>
                      <td className="num">{b.runsConceded}</td>
                      <td className="num strong">{b.wickets}</td>
                      <td className="num">{b.economy}</td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </article>
      </div>

      {/* Match Analytics Charts */}
      <MatchAnalytics feed={feed} matchState={matchState} />

      {/* Preview Video, Venue, Highlights Timeline, AI Preview & Playing XI */}
      <MatchExperienceSections matchState={matchState} feed={feed} />

      {/* Ball-by-Ball Commentary Timeline */}
      <article className="card dash-card feed-card" aria-label="Ball-by-ball commentary">
        <div className="feed-header">
          <h3 className="table-title" style={{ margin: 0 }}>
            Ball-by-Ball Commentary
          </h3>
          <span className="dash-sub" style={{ margin: 0 }}>
            Cycle {matchState.cycleNumber} · Simulated International T20
          </span>
        </div>

        {feed.length === 0 ? (
          <p className="dash-sub" style={{ marginTop: 12 }}>
            Deliveries will stream here automatically every 3 seconds.
          </p>
        ) : (
          <ul className="ball-feed">
            {feed.map((ball) => {
              const comm = commentaryBySeq[ball.seq];
              return (
                <li key={ball.seq} className="ball-feed-item">
                  <span className={chipClass(ball)}>{ball.label}</span>
                  <div className="ball-feed-body">
                    <span className="ball-feed-desc">
                      {mapDeliveryDisplayText(ball.description)}
                    </span>
                    {comm?.status === "completed" && comm.text && (
                      <span className="ball-ai-commentary">
                        <span className="ai-tag">AI</span> {mapDeliveryDisplayText(comm.text)}
                      </span>
                    )}
                    <span className="ball-feed-meta">
                      Innings {ball.innings} · Over {ball.overDisplay}
                      {comm?.status === "unavailable" ? " · AI commentary paused" : ""}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </article>

      {/* International Teams Directory */}
      <InternationalTeams />
    </div>
  );
}
