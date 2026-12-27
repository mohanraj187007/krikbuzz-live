/**
 * Determines whether an incoming delivery should trigger a refresh of
 * authoritative backend prediction availability.
 * Triggers on:
 * - First delivery of a new over (legal OR illegal wide/no-ball)
 * - Innings change
 * - Demo cycle change
 * - Match completion transition
 */
export function shouldRefreshPredictionTarget(prev, delivery) {
  if (!delivery || delivery.type !== "ball") return false;
  if (!prev) return true;

  if (prev.cycleId !== delivery.cycleId) return true;
  if (prev.innings !== delivery.innings) return true;
  if (prev.overNumber !== delivery.overNumber) return true;

  const nextStatus = delivery.state?.status ?? prev.status;
  if (prev.status !== "completed" && nextStatus === "completed") return true;

  return false;
}

export function buildPredictionTargetKey(availability) {
  if (!availability || !availability.isAvailable || !availability.predictableOver) {
    return "";
  }
  return `${availability.cycleId}:${availability.innings}:${availability.predictableOver}`;
}
