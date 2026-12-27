import { parseRetryAfterMsFromResponse } from "./retryCountdown.js";

export class ApiError extends Error {
  constructor(message, { status = 0, code = "UNKNOWN_ERROR", retryAfterMs = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryAfterMs = retryAfterMs;
  }
}

async function request(path, { method = "GET", body, token } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      "Cannot reach the Krikbuzz Live server. Make sure the backend is running on port 3000.",
      { status: 0, code: "NETWORK_ERROR" }
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const fallbackMessage =
      response.status === 429
        ? "Too many attempts. Please wait a few minutes and try again."
        : "Something went wrong. Please try again.";
    const retryAfterMs = parseRetryAfterMsFromResponse(
      data,
      response.headers?.get?.("retry-after")
    );
    throw new ApiError(data?.error || fallbackMessage, {
      status: response.status,
      code: data?.code || `HTTP_${response.status}`,
      retryAfterMs,
    });
  }

  return data;
}

export const api = {
  signup(payload) {
    return request("/api/auth/signup", { method: "POST", body: payload });
  },
  login(payload) {
    return request("/api/auth/login", { method: "POST", body: payload });
  },
  google(credential) {
    return request("/api/auth/google", { method: "POST", body: { credential } });
  },
  me(token) {
    return request("/api/auth/me", { method: "GET", token });
  },
  adminCheck(token) {
    return request("/api/admin/check", { method: "GET", token });
  },
  matches() {
    return request("/api/matches", { method: "GET" });
  },
  matchSnapshot(matchId) {
    return request(`/api/matches/${encodeURIComponent(matchId)}`, { method: "GET" });
  },
  matchBalls(matchId, since = 0) {
    return request(
      `/api/matches/${encodeURIComponent(matchId)}/balls?since=${encodeURIComponent(since)}`,
      { method: "GET" }
    );
  },
  simulateBall(matchId, token, event = undefined) {
    return request(`/api/matches/${encodeURIComponent(matchId)}/simulate`, {
      method: "POST",
      token,
      body: event ? { event } : {},
    });
  },
  predictionStatus(matchId) {
    return request(`/api/matches/${encodeURIComponent(matchId)}/predictions/status`, {
      method: "GET",
    });
  },
  myPredictions(matchId, token, cycleId = null) {
    const qs = cycleId ? `?cycleId=${encodeURIComponent(cycleId)}` : "";
    return request(`/api/matches/${encodeURIComponent(matchId)}/predictions${qs}`, {
      method: "GET",
      token,
    });
  },
  submitPrediction(matchId, token, payload) {
    return request(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
      method: "POST",
      token,
      body: payload,
    });
  },
  leaderboard(matchId, cycleId = null) {
    const qs = cycleId ? `?cycleId=${encodeURIComponent(cycleId)}` : "";
    return request(`/api/matches/${encodeURIComponent(matchId)}/leaderboard${qs}`, {
      method: "GET",
    });
  },
  chatHistory(matchId, { beforeId = null, afterId = null, limit = 40 } = {}) {
    const params = new URLSearchParams({ limit: String(limit) });
    if (beforeId != null) params.set("beforeId", String(beforeId));
    if (afterId != null) params.set("afterId", String(afterId));
    return request(`/api/matches/${encodeURIComponent(matchId)}/chat?${params.toString()}`, {
      method: "GET",
    });
  },
  sendChat(matchId, token, text) {
    return request(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
      method: "POST",
      token,
      body: { text },
    });
  },
  commentary(matchId, { cycleId = null, since = 0 } = {}) {
    const params = new URLSearchParams({ since: String(since) });
    if (cycleId != null) params.set("cycleId", String(cycleId));
    return request(`/api/matches/${encodeURIComponent(matchId)}/commentary?${params.toString()}`, {
      method: "GET",
    });
  },
  askMatch(matchId, token, question) {
    return request(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
      method: "POST",
      token,
      body: { question },
    });
  },
  getPreferences(token) {
    return request("/api/preferences", {
      method: "GET",
      token,
    });
  },
  toggleFavoriteTeam(token, teamCode) {
    return request("/api/preferences/favorites/toggle", {
      method: "POST",
      token,
      body: { teamCode },
    });
  },
  setMatchReminder(token, matchId, minutesBefore) {
    return request("/api/preferences/reminders", {
      method: "POST",
      token,
      body: { matchId, minutesBefore },
    });
  },
};
