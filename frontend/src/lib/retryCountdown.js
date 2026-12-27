/**
 * Extracts retry wait time in milliseconds from JSON body (`retryAfterMs`)
 * or standard HTTP `Retry-After` header (seconds or HTTP-date).
 */
export function parseRetryAfterMsFromResponse(data, retryAfterHeader, nowMs = Date.now()) {
  if (typeof data?.retryAfterMs === "number" && Number.isFinite(data.retryAfterMs) && data.retryAfterMs > 0) {
    return Math.ceil(data.retryAfterMs);
  }
  if (retryAfterHeader != null && String(retryAfterHeader).trim() !== "") {
    const raw = String(retryAfterHeader).trim();
    const secs = Number(raw);
    if (Number.isFinite(secs) && secs > 0) {
      return Math.ceil(secs * 1000);
    }
    const targetMs = Date.parse(raw);
    if (Number.isFinite(targetMs) && targetMs > nowMs) {
      return targetMs - nowMs;
    }
  }
  return null;
}

export function getRemainingSeconds(deadlineMs, nowMs = Date.now()) {
  if (!deadlineMs || !Number.isFinite(deadlineMs)) return 0;
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
}
