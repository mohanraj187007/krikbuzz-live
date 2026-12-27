import { WebSocket, WebSocketServer } from "ws";

const MAX_BUFFERED_BYTES = 512 * 1024; // 512 KB backpressure limit per slow client
const HEARTBEAT_INTERVAL_MS = 25000;

function parseSinceParam(raw) {
  if (raw === null || raw === "") {
    return { ok: true, value: 0 };
  }
  if (!/^\d+$/.test(raw)) {
    return { ok: false, error: "Query parameter 'since' must be a nonnegative integer." };
  }
  const value = Number.parseInt(raw, 10);
  if (!Number.isSafeInteger(value) || value < 0) {
    return { ok: false, error: "Query parameter 'since' must be a safe nonnegative integer." };
  }
  return { ok: true, value };
}

export function createWebSocketHub({ server, matchService, path = "/ws" }) {
  const wss = new WebSocketServer({ noServer: true });
  const clientsByMatch = new Map(); // matchId -> Set<ClientRecord>
  let closed = false;

  function addClient(matchId, record) {
    let set = clientsByMatch.get(matchId);
    if (!set) {
      set = new Set();
      clientsByMatch.set(matchId, set);
    }
    set.add(record);
  }

  function removeClient(matchId, record) {
    const set = clientsByMatch.get(matchId);
    if (!set) return;
    set.delete(record);
    if (set.size === 0) {
      clientsByMatch.delete(matchId);
    }
  }

  function safeSend(record, payloadJson) {
    const { ws } = record;
    if (ws.readyState !== WebSocket.OPEN) {
      return false;
    }

    // Drop slow clients cleanly so they can reconnect and replay missed balls via `since`.
    if (ws.bufferedAmount > MAX_BUFFERED_BYTES) {
      ws.close(1013, "Slow consumer; reconnect to resume");
      return false;
    }

    try {
      ws.send(payloadJson);
      return true;
    } catch {
      ws.terminate();
      return false;
    }
  }

  function broadcastDelivery(delivery) {
    const set = clientsByMatch.get(delivery.matchId);
    if (!set || set.size === 0) return;

    const payloadJson = JSON.stringify(delivery);

    for (const record of set) {
      if (record.ws.readyState !== WebSocket.OPEN) {
        removeClient(delivery.matchId, record);
        continue;
      }

      if (record.buffering) {
        // Explicit replay/live handoff: buffer concurrent live balls while replay runs.
        record.buffer.push({ seq: delivery.seq, payloadJson });
        continue;
      }

      if (delivery.seq <= record.lastSentSeq) {
        continue;
      }

      if (safeSend(record, payloadJson)) {
        record.lastSentSeq = delivery.seq;
      }
    }
  }

  async function handleConnection(ws, matchId, since) {
    const record = {
      ws,
      matchId,
      isAlive: true,
      buffering: true,
      buffer: [],
      lastSentSeq: since,
    };

    ws.on("pong", () => {
      record.isAlive = true;
    });

    ws.on("close", () => {
      removeClient(matchId, record);
    });

    ws.on("error", () => {
      removeClient(matchId, record);
    });

    // Register in buffering mode BEFORE reading from DB so no ball is lost at the boundary.
    addClient(matchId, record);

    try {
      const missed = await matchService.getDeliveriesSince(matchId, since);
      if (missed === null) {
        ws.close(1008, "Unknown matchId");
        removeClient(matchId, record);
        return;
      }

      if (ws.readyState !== WebSocket.OPEN) {
        removeClient(matchId, record);
        return;
      }

      let watermarkSeq = since;
      for (const delivery of missed) {
        if (delivery.seq <= watermarkSeq) continue;
        if (!safeSend(record, JSON.stringify(delivery))) {
          removeClient(matchId, record);
          return;
        }
        watermarkSeq = delivery.seq;
        record.lastSentSeq = watermarkSeq;
      }

      // Flush buffered live events that arrived during replay, ordered and deduplicated.
      record.buffer.sort((a, b) => a.seq - b.seq);
      for (const item of record.buffer) {
        if (item.seq <= watermarkSeq) continue;
        if (!safeSend(record, item.payloadJson)) {
          removeClient(matchId, record);
          return;
        }
        watermarkSeq = item.seq;
        record.lastSentSeq = watermarkSeq;
      }

      record.buffer.length = 0;
      record.buffering = false;
    } catch {
      ws.close(1011, "Failed to replay missed deliveries");
      removeClient(matchId, record);
    }
  }

  function onUpgrade(req, socket, head) {
    if (closed) {
      socket.destroy();
      return;
    }

    let url;
    try {
      url = new URL(req.url || "/", "http://localhost");
    } catch {
      socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
      socket.destroy();
      return;
    }

    if (url.pathname !== path) {
      socket.destroy();
      return;
    }

    const matchId = (url.searchParams.get("matchId") || "").trim();
    if (!matchId) {
      socket.write("HTTP/1.1 400 Bad Request\r\n\r\nMissing matchId");
      socket.destroy();
      return;
    }

    const sinceParsed = parseSinceParam(url.searchParams.get("since"));
    if (!sinceParsed.ok) {
      socket.write("HTTP/1.1 400 Bad Request\r\n\r\nInvalid since parameter");
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, matchId, sinceParsed.value);
    });
  }

  wss.on("connection", (ws, matchId, since) => {
    void handleConnection(ws, matchId, since);
  });

  server.on("upgrade", onUpgrade);

  const heartbeatTimer = setInterval(() => {
    for (const set of clientsByMatch.values()) {
      for (const record of set) {
        if (!record.isAlive) {
          removeClient(record.matchId, record);
          record.ws.terminate();
          continue;
        }
        record.isAlive = false;
        if (record.ws.readyState === WebSocket.OPEN) {
          record.ws.ping();
        }
      }
    }
  }, HEARTBEAT_INTERVAL_MS);
  heartbeatTimer.unref?.();

  function broadcastEvent(matchId, eventObj) {
    const set = clientsByMatch.get(matchId);
    if (!set || set.size === 0) return;

    const payloadJson = JSON.stringify(eventObj);
    for (const record of set) {
      if (record.ws.readyState !== WebSocket.OPEN) {
        removeClient(matchId, record);
        continue;
      }
      // Non-ball events (chat, commentary, leaderboard_updated, prediction_settled)
      // never consume ball sequence numbers or interfere with ball replay buffers.
      safeSend(record, payloadJson);
    }
  }

  function close() {
    if (closed) return Promise.resolve();
    closed = true;
    clearInterval(heartbeatTimer);
    server.off("upgrade", onUpgrade);

    for (const set of clientsByMatch.values()) {
      for (const record of set) {
        record.ws.close(1001, "Server shutting down");
      }
    }
    clientsByMatch.clear();

    return new Promise((resolve) => {
      wss.close(() => resolve());
    });
  }

  return {
    broadcastDelivery,
    broadcastEvent,
    close,
    getClientCount(matchId) {
      return clientsByMatch.get(matchId)?.size || 0;
    },
  };
}
