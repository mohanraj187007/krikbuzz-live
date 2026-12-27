import { useEffect } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { useLiveMatch } from "../hooks/useLiveMatch.js";
import { api } from "../lib/api.js";
import GlobalMatchHome from "./GlobalMatchHome.jsx";
import MatchCentre from "./MatchCentre.jsx";

export default function DashboardPage({
  activeView = "home",
  category = "all",
  onSelectCategory,
  onOpenMatch,
  onNavigateView,
  notifEnabled = false,
}) {
  const { token, clearSession, setSession } = useAuth();
  // Single shared WebSocket connection across all views.
  const liveMatch = useLiveMatch("demo");

  useEffect(() => {
    let cancelled = false;

    async function verifySession() {
      try {
        const res = await api.me(token);
        if (!cancelled && res?.user) {
          setSession(token, res.user);
        }
      } catch (err) {
        if (!cancelled && err.status === 401) {
          clearSession(err.message || "Your session expired. Please sign in again.");
        }
      }
    }

    void verifySession();
    return () => {
      cancelled = true;
    };
  }, [token, setSession, clearSession]);

  if (activeView === "match") {
    return (
      <section aria-label="Live match centre">
        <MatchCentre matchId="demo" notifEnabled={notifEnabled} liveMatchData={liveMatch} />
      </section>
    );
  }

  return (
    <section aria-label={`Krikbuzz Live ${activeView}`}>
      <GlobalMatchHome
        mode={activeView}
        category={category}
        onSelectCategory={onSelectCategory}
        liveMatchState={liveMatch.matchState}
        liveFeed={liveMatch.feed}
        commentaryBySeq={liveMatch.commentaryBySeq}
        connectionStatus={liveMatch.connectionStatus}
        onOpenMatch={onOpenMatch}
        onNavigateView={onNavigateView}
      />
    </section>
  );
}
