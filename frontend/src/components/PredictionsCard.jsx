import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../lib/api.js";
import { buildPredictionTargetKey } from "../lib/predictionTarget.js";
import { TargetIcon } from "./Icons.jsx";

const BUCKETS = [
  { id: "0-5", label: "0–5", unit: "runs", hint: "Quiet over" },
  { id: "6-10", label: "6–10", unit: "runs", hint: "Steady pace" },
  { id: "11+", label: "11+", unit: "runs", hint: "Big over" },
];

export default function PredictionsCard({ matchId = "demo", refreshSignal = 0, currentCycleId = null }) {
  const { token, clearSession } = useAuth();
  const [availability, setAvailability] = useState(null);
  const [predictions, setPredictions] = useState([]);
  const [selectedBucket, setSelectedBucket] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const lastTargetKeyRef = useRef("");

  const loadPredictions = useCallback(async () => {
    try {
      const res = await api.myPredictions(matchId, token, currentCycleId);
      const nextAvailability = res.availability || null;
      const nextKey = buildPredictionTargetKey(nextAvailability);

      // Preserve selectedBucket ONLY while the target (cycle:innings:over) stays unchanged.
      if (lastTargetKeyRef.current && nextKey !== lastTargetKeyRef.current) {
        setSelectedBucket("");
        setSuccess("");
      }
      lastTargetKeyRef.current = nextKey;

      setPredictions(res.predictions || []);
      setAvailability(nextAvailability);
    } catch (err) {
      if (err.status === 401) {
        clearSession(err.message || "Your session expired. Please sign in again.");
      }
    }
  }, [matchId, token, currentCycleId, clearSession]);

  useEffect(() => {
    void loadPredictions();
  }, [loadPredictions, refreshSignal]);

  const targetOver = availability?.predictableOver;
  const targetInnings = availability?.innings;
  const existingForTarget = predictions.find(
    (p) => p.innings === targetInnings && p.over === targetOver
  );

  async function handleSubmit() {
    if (!availability?.isAvailable || !selectedBucket || !targetOver) return;
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await api.submitPrediction(matchId, token, {
        innings: targetInnings,
        over: targetOver,
        bucket: selectedBucket,
        cycleId: availability.cycleId,
      });
      setPredictions((prev) => [...prev, res.prediction]);
      setSuccess(`Locked in ${selectedBucket} for Innings ${targetInnings}, Over ${targetOver}.`);
      setSelectedBucket("");
    } catch (err) {
      if (err.status === 401) {
        clearSession(err.message || "Your session expired. Please sign in again.");
        return;
      }
      setError(err.message || "Could not submit prediction.");
      void loadPredictions();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <article className="card dash-card p3-card pred-card" aria-label="Over predictions">
      <div className="p3-card-header">
        <h3 className="table-title heading-with-icon" style={{ margin: 0 }}>
          <TargetIcon size={18} className="heading-icon" />
          <span>Over Predictions</span>
        </h3>
        {availability?.isAvailable && targetOver ? (
          <span className="status-pill status-pill--upcoming">
            Inn {targetInnings} · Over {targetOver}
          </span>
        ) : (
          <span className="format-badge">Waiting for next over</span>
        )}
      </div>

      <div className="pred-scoring-strip" aria-label="Scoring rules">
        <span className="pred-rule-chip is-exact">
          <span className="pred-rule-dot" aria-hidden="true" />
          Exact <strong>+10 pts</strong>
        </span>
        <span className="pred-rule-chip is-adj">
          <span className="pred-rule-dot" aria-hidden="true" />
          Adjacent <strong>+3 pts</strong>
        </span>
        <span className="pred-rule-note">Locks on 1st ball (incl. wd/nb)</span>
      </div>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="alert alert--success" role="status">
          {success}
        </div>
      )}

      {existingForTarget ? (
        <div className="pred-locked-box">
          <div className="pred-locked-main">
            <span className="pred-locked-label">Locked Pick · Over {targetOver}</span>
            <strong className="pred-locked-pick">{existingForTarget.bucket} runs</strong>
          </div>
          <span className="status-pill status-pill--live">{existingForTarget.status}</span>
        </div>
      ) : availability?.isAvailable ? (
        <>
          <div className="bucket-grid pred-bucket-grid" role="radiogroup" aria-label="Run total bucket">
            {BUCKETS.map((b) => {
              const active = selectedBucket === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`bucket-btn ${active ? "is-selected" : ""}`}
                  onClick={() => setSelectedBucket(b.id)}
                  disabled={submitting}
                >
                  <span className="bucket-value">{b.label}</span>
                  <span className="bucket-unit">{b.unit}</span>
                  <span className="bucket-hint">{b.hint}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className={`submit-btn pred-submit-btn ${selectedBucket ? "is-ready" : ""}`}
            onClick={handleSubmit}
            disabled={!selectedBucket || submitting}
          >
            {submitting
              ? "Submitting…"
              : selectedBucket
                ? `Lock In ${selectedBucket} runs · Over ${targetOver}`
                : `Select a range for Over ${targetOver}`}
          </button>
        </>
      ) : (
        <div className="pred-empty-box">
          <p className="dash-sub" style={{ margin: 0 }}>
            No unstarted over is currently open for prediction.
          </p>
        </div>
      )}

      {predictions.length > 0 && (
        <div className="pred-history-wrap">
          <span className="pred-history-label">Recent Picks</span>
          <ul className="pred-history">
            {[...predictions]
              .reverse()
              .slice(0, 5)
              .map((p) => (
                <li key={p.id} className="pred-history-item">
                  <span className="pred-history-target">
                    Inn {p.innings} · Over {p.over} — <strong>{p.bucket}</strong>
                    {p.isShortenedOver ? " (shortened)" : ""}
                  </span>
                  <span
                    className={`pred-outcome ${
                      p.status === "settled"
                        ? p.points > 0
                          ? "is-won"
                          : "is-lost"
                        : p.status === "void"
                          ? "is-void"
                          : "is-pending"
                    }`}
                  >
                    {p.status === "settled"
                      ? `${p.actualRuns} runs · +${p.points} pts`
                      : p.status === "void"
                        ? "Void (0 pts)"
                        : "Pending"}
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}
    </article>
  );
}
