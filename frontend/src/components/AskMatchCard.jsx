import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../lib/api.js";
import { mapDeliveryDisplayText } from "../lib/internationalTeams.js";
import { MicIcon, SparkleIcon, VolumeIcon } from "./Icons.jsx";

const SUGGESTED_QUESTIONS = [
  "Who is the top scorer?",
  "What is the current run rate?",
  "Who has taken the most wickets?",
  "What is the current score?",
];

export default function AskMatchCard({ matchId = "demo", currentOvers = null }) {
  const { token, clearSession } = useAuth();
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const SpeechRec =
    typeof window !== "undefined"
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;
  const hasSpeechSynthesis = typeof window !== "undefined" && "speechSynthesis" in window;

  async function submitQuestion(text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setError("");
    setAsking(true);
    try {
      const res = await api.askMatch(matchId, token, trimmed);
      setResult({
        ...res,
        answer: mapDeliveryDisplayText(res.answer),
      });
    } catch (err) {
      if (err.status === 401) {
        clearSession(err.message || "Your session expired. Please sign in again.");
        return;
      }
      setError(err.message || "Could not answer your question right now.");
    } finally {
      setAsking(false);
    }
  }

  function handleVoiceAsk() {
    if (!SpeechRec) {
      setError("Voice input is not supported in this browser.");
      return;
    }
    setError("");
    const recognition = new SpeechRec();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setListening(true);

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setQuestion(transcript);
        void submitQuestion(transcript);
      }
    };
    recognition.onerror = () => {
      setError("Microphone permission denied or voice recognition failed.");
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognition.start();
  }

  function handleSpeakAnswer() {
    if (!hasSpeechSynthesis || !result?.answer) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(result.answer);
    utter.lang = "en-IN";
    window.speechSynthesis.speak(utter);
  }

  return (
    <article className="card dash-card p3-card" aria-label="Ask the Match">
      <div className="p3-card-header">
        <h3 className="table-title heading-with-icon" style={{ margin: 0 }}>
          <SparkleIcon size={17} className="heading-icon is-cyan-icon" />
          <span>Ask the Match</span>
        </h3>
        <span className="format-badge">Grounded stats</span>
      </div>

      <div className="suggested-chips">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            className="chip-btn"
            onClick={() => {
              setQuestion(q);
              void submitQuestion(q);
            }}
            disabled={asking}
          >
            {q}
          </button>
        ))}
      </div>

      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
      >
        <label htmlFor="ask-match-input" className="sr-only">
          Ask a question about the current match
        </label>
        <input
          id="ask-match-input"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Who is the top scorer?"
          maxLength={300}
          disabled={asking}
        />
        <button
          type="button"
          className={`icon-btn mic-btn ${listening ? "is-listening" : ""}`}
          onClick={handleVoiceAsk}
          disabled={asking || listening}
          aria-label={listening ? "Listening…" : "Ask with voice"}
          title={SpeechRec ? "Ask with voice" : "Voice input unsupported in this browser"}
        >
          <MicIcon size={16} />
        </button>
        <button
          type="submit"
          className="icon-btn icon-btn--accent"
          disabled={asking || !question.trim()}
        >
          {asking ? "Asking…" : "Ask"}
        </button>
      </form>

      {error && (
        <div className="alert" role="alert" style={{ marginTop: 12 }}>
          {error}
        </div>
      )}

      {result && (
        <div className="ask-answer-box" role="status">
          <div className="ask-answer-top">
            <p className="ask-answer-text">{result.answer}</p>
            {hasSpeechSynthesis && (
              <button
                type="button"
                className="icon-btn speak-btn"
                onClick={handleSpeakAnswer}
                aria-label="Read answer aloud"
                title="Read answer aloud"
              >
                <VolumeIcon size={15} />
              </button>
            )}
          </div>
          <span className="ask-meta">
            {result.fallback ? "Verified match summary" : "AI-phrased from match stats"} · As of
            Innings {result.watermark?.innings ?? "—"}
            {currentOvers ? `, Over ${currentOvers}` : ""}
          </span>
          {result.watermark?.seq != null && (
            <details className="ask-details">
              <summary>Details</summary>
              <span>
                Cycle {result.watermark.cycleNumber ?? result.watermark.cycleId} · Snapshot #
                {result.watermark.seq}
              </span>
            </details>
          )}
        </div>
      )}
    </article>
  );
}
