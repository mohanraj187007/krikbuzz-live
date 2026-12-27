import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api.js";
import { shouldRefreshPredictionTarget } from "../lib/predictionTarget.js";

const MAX_FEED_ITEMS = 40;
const BASE_BACKOFF_MS = 600;
const MAX_BACKOFF_MS = 10000;

function buildWsUrl(matchId, since) {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const host = window.location.host;
  return `${protocol}//${host}/ws?matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(since)}`;
}

function normalizeCycleFeed(existingFeed, incomingDelivery) {
  if (existingFeed.length > 0 && existingFeed[0].cycleId !== incomingDelivery.cycleId) {
    // New demo cycle started: keep feed scoped to the active cycle so stats never mix.
    return [incomingDelivery];
  }
  return [incomingDelivery, ...existingFeed].slice(0, MAX_FEED_ITEMS);
}

export function useLiveMatch(matchId = "demo") {
  const [matchState, setMatchState] = useState(null);
  const [feed, setFeed] = useState([]);
  const [commentaryBySeq, setCommentaryBySeq] = useState({});
  const [chatMessages, setChatMessages] = useState([]);
  const [leaderboard, setLeaderboard] = useState({ cycleId: null, cycleNumber: null, entries: [] });
  const [predictionSignal, setPredictionSignal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connectionStatus, setConnectionStatus] = useState("connecting");
  const [lastSeq, setLastSeq] = useState(0);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);

  const lastSeqRef = useRef(0);
  const cycleIdRef = useRef(null);
  const targetMetaRef = useRef(null); // { cycleId, innings, overNumber, status }
  const lastChatIdRef = useRef(0);
  const unmountedRef = useRef(false);
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const recoveringRef = useRef(false);

  const applyDelivery = useCallback((delivery) => {
    if (!delivery || delivery.type !== "ball" || typeof delivery.seq !== "number") {
      return;
    }

    if (delivery.seq <= lastSeqRef.current) {
      return;
    }

    const cycleChanged = cycleIdRef.current != null && cycleIdRef.current !== delivery.cycleId;
    const needsPredictionRefresh = shouldRefreshPredictionTarget(targetMetaRef.current, delivery);

    lastSeqRef.current = delivery.seq;
    cycleIdRef.current = delivery.cycleId;
    targetMetaRef.current = {
      cycleId: delivery.cycleId,
      innings: delivery.innings,
      overNumber: delivery.overNumber,
      status: delivery.state?.status ?? null,
    };
    setLastSeq(delivery.seq);

    if (delivery.state) {
      setMatchState(delivery.state);
    }

    if (cycleChanged) {
      setCommentaryBySeq({});
    }
    if (needsPredictionRefresh) {
      setPredictionSignal((n) => n + 1);
    }

    setFeed((prev) => normalizeCycleFeed(prev, delivery));
  }, []);

  const mergeChatMessage = useCallback((msg) => {
    if (!msg || typeof msg.id !== "number") return;
    setChatMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      const next = [...prev, msg].sort((a, b) => a.id - b.id);
      const maxId = next[next.length - 1]?.id || 0;
      if (maxId > lastChatIdRef.current) lastChatIdRef.current = maxId;
      return next;
    });
  }, []);

  const prependChatMessages = useCallback((older) => {
    if (!Array.isArray(older) || older.length === 0) return;
    setChatMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const uniqueOlder = older.filter((m) => !seen.has(m.id));
      return [...uniqueOlder, ...prev].sort((a, b) => a.id - b.id);
    });
  }, []);

  const applyCommentary = useCallback((item) => {
    if (!item || typeof item.seq !== "number") return;
    // Ignore late AI commentary belonging to an earlier cycle.
    if (cycleIdRef.current != null && item.cycleId !== cycleIdRef.current) return;
    setCommentaryBySeq((prev) => ({
      ...prev,
      [item.seq]: {
        status: item.status,
        text: item.text || null,
        cycleId: item.cycleId,
      },
    }));
  }, []);

  const refreshAuxiliary = useCallback(async () => {
    try {
      const [lb, chatRes, commRes] = await Promise.all([
        api.leaderboard(matchId),
        api.chatHistory(matchId, { afterId: lastChatIdRef.current, limit: 50 }),
        api.commentary(matchId, {
          cycleId: cycleIdRef.current,
          since: Math.max(0, lastSeqRef.current - MAX_FEED_ITEMS),
        }),
      ]);
      if (unmountedRef.current) return;
      if (lb) setLeaderboard(lb);
      for (const m of chatRes?.messages || []) mergeChatMessage(m);
      for (const c of commRes?.commentary || []) applyCommentary(c);
      setPredictionSignal((n) => n + 1);
    } catch {
      // Non-fatal auxiliary refresh.
    }
  }, [matchId, mergeChatMessage, applyCommentary]);

  const recoverGap = useCallback(async () => {
    if (recoveringRef.current || unmountedRef.current) return;
    recoveringRef.current = true;
    try {
      const res = await api.matchBalls(matchId, lastSeqRef.current);
      if (unmountedRef.current) return;
      for (const ball of res.balls || []) {
        applyDelivery(ball);
      }
    } catch {
      // Next reconnect attempt will retry replay.
    } finally {
      recoveringRef.current = false;
    }
  }, [matchId, applyDelivery]);

  useEffect(() => {
    unmountedRef.current = false;
    let attempt = 0;

    function clearReconnectTimer() {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    }

    function connectWebSocket() {
      if (unmountedRef.current) return;

      setConnectionStatus(attempt === 0 ? "connecting" : "reconnecting");

      let ws;
      try {
        ws = new WebSocket(buildWsUrl(matchId, lastSeqRef.current));
      } catch {
        scheduleReconnect();
        return;
      }

      wsRef.current = ws;

      ws.onopen = () => {
        if (unmountedRef.current) {
          ws.close();
          return;
        }
        const wasReconnect = attempt > 0;
        attempt = 0;
        setReconnectAttempt(0);
        setConnectionStatus("live");
        if (wasReconnect) {
          void refreshAuxiliary();
        }
      };

      ws.onmessage = (event) => {
        if (unmountedRef.current) return;
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        // Route non-ball events by type BEFORE ball-gap logic!
        if (msg?.type === "chat") {
          mergeChatMessage(msg);
          return;
        }
        if (msg?.type === "commentary") {
          applyCommentary(msg);
          return;
        }
        if (msg?.type === "leaderboard_updated") {
          if (cycleIdRef.current == null || msg.cycleId === cycleIdRef.current) {
            setLeaderboard({
              cycleId: msg.cycleId,
              cycleNumber: msg.cycleNumber,
              entries: msg.entries || [],
            });
          }
          return;
        }
        if (msg?.type === "prediction_settled") {
          setPredictionSignal((n) => n + 1);
          return;
        }

        if (msg?.type !== "ball" || typeof msg.seq !== "number") {
          return;
        }

        if (msg.seq <= lastSeqRef.current) {
          return;
        }

        if (lastSeqRef.current > 0 && msg.seq > lastSeqRef.current + 1) {
          void recoverGap();
          return;
        }

        applyDelivery(msg);
      };

      ws.onclose = () => {
        if (unmountedRef.current) return;
        wsRef.current = null;
        scheduleReconnect();
      };

      ws.onerror = () => {
        // Close event handles reconnect scheduling.
      };
    }

    function scheduleReconnect() {
      if (unmountedRef.current) return;
      clearReconnectTimer();
      attempt += 1;
      setReconnectAttempt(attempt);
      setConnectionStatus(attempt > 5 ? "offline" : "reconnecting");

      const expDelay = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** Math.min(attempt - 1, 5));
      const jitter = Math.floor(Math.random() * 400);
      reconnectTimerRef.current = setTimeout(connectWebSocket, expDelay + jitter);
    }

    async function bootstrap() {
      setLoading(true);
      setError("");

      try {
        const snapshot = await api.matchSnapshot(matchId);
        if (unmountedRef.current) return;

        const watermark = Number(snapshot.lastSeq || 0);
        const activeCycleId = snapshot.state?.cycleId ?? null;
        const activeInnings = snapshot.state?.currentInnings ?? null;
        const activeLegalBalls = snapshot.state?.score?.legalBalls ?? 0;
        const activeCompletedOvers = Math.floor(activeLegalBalls / 6);
        lastSeqRef.current = watermark;
        cycleIdRef.current = activeCycleId;
        targetMetaRef.current = {
          cycleId: activeCycleId,
          innings: activeInnings,
          // Track current over only after at least one delivery exists in it.
          overNumber: activeLegalBalls % 6 > 0 ? activeCompletedOvers : null,
          status: snapshot.state?.status ?? null,
        };
        setLastSeq(watermark);
        setMatchState(snapshot.state || null);

        const sinceForHistory = Math.max(0, watermark - MAX_FEED_ITEMS);
        const [historyRes, commRes, lbRes, chatRes] = await Promise.allSettled([
          api.matchBalls(matchId, sinceForHistory),
          api.commentary(matchId, { cycleId: activeCycleId, since: sinceForHistory }),
          api.leaderboard(matchId),
          api.chatHistory(matchId, { limit: 40 }),
        ]);

        if (!unmountedRef.current) {
          if (historyRes.status === "fulfilled") {
            const cycleBalls = (historyRes.value.balls || [])
              .filter((b) => activeCycleId == null || b.cycleId === activeCycleId)
              .sort((a, b) => b.seq - a.seq)
              .slice(0, MAX_FEED_ITEMS);
            setFeed(cycleBalls);
            if (cycleBalls.length > 0 && cycleBalls[0].innings === activeInnings) {
              // Seed overNumber from the latest persisted delivery (catches wides/no-balls at ball 0!).
              targetMetaRef.current = {
                ...targetMetaRef.current,
                overNumber: cycleBalls[0].overNumber,
              };
            }
          }
          if (commRes.status === "fulfilled") {
            const nextMap = {};
            for (const c of commRes.value.commentary || []) {
              nextMap[c.seq] = { status: c.status, text: c.text || null, cycleId: c.cycleId };
            }
            setCommentaryBySeq(nextMap);
          }
          if (lbRes.status === "fulfilled" && lbRes.value) {
            setLeaderboard(lbRes.value);
          }
          if (chatRes.status === "fulfilled") {
            const msgs = chatRes.value.messages || [];
            setChatMessages(msgs);
            if (msgs.length > 0) {
              lastChatIdRef.current = msgs[msgs.length - 1].id;
            }
          }
        }

        setLoading(false);
        connectWebSocket();
      } catch (err) {
        if (unmountedRef.current) return;
        setError(err.message || "Unable to load live match data.");
        setConnectionStatus("offline");
        setLoading(false);
      }
    }

    if (!matchId) {
      return undefined;
    }

    void bootstrap();

    return () => {
      unmountedRef.current = true;
      clearReconnectTimer();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [matchId, applyDelivery, applyCommentary, mergeChatMessage, refreshAuxiliary, recoverGap]);

  return {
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
    lastSeq,
    reconnectAttempt,
  };
}
