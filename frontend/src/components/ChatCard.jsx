import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../lib/api.js";
import {
  CRICKET_STICKERS,
  encodeStickerToken,
  GAMING_EMOTES,
  GLOSSY_EMOJIS,
  parseStickerToken,
  QUICK_REACTIONS,
  STICKER_BY_ID,
} from "../lib/cricketStickers.js";
import { getRemainingSeconds } from "../lib/retryCountdown.js";
import { CricketStickerArt } from "./CricketStickerIcon.jsx";
import { ChatIcon, getAvatarTone, getInitials } from "./Icons.jsx";

const RECENT_STICKERS_KEY = "krikbuzz-recent-stickers";
const RECENT_EMOJIS_KEY = "krikbuzz-recent-emojis";

function readRecent(key) {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

function saveRecent(key, value) {
  try {
    const next = [value, ...readRecent(key).filter((i) => i !== value)].slice(0, 8);
    window.localStorage.setItem(key, JSON.stringify(next));
    return next;
  } catch {
    return [value];
  }
}

export default function ChatCard({
  matchId = "demo",
  messages,
  onMessagePosted,
  onPrependMessages,
  connectionStatus,
}) {
  const { token, user, clearSession } = useAuth();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [retryDeadlineMs, setRetryDeadlineMs] = useState(null);
  const [remainingSecs, setRemainingSecs] = useState(0);

  // Unified 3-tab picker: "emojis" | "stickers" | "emotes"
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState("stickers");
  const [pickerSearch, setPickerSearch] = useState("");
  const [recentStickers, setRecentStickers] = useState(() =>
    typeof window !== "undefined" ? readRecent(RECENT_STICKERS_KEY) : []
  );
  const [recentEmojis, setRecentEmojis] = useState(() =>
    typeof window !== "undefined" ? readRecent(RECENT_EMOJIS_KEY) : []
  );

  useEffect(() => {
    if (!retryDeadlineMs) return undefined;
    const updateRemaining = () => {
      const next = getRemainingSeconds(retryDeadlineMs, Date.now());
      setRemainingSecs(next);
      if (next <= 0) {
        setRetryDeadlineMs(null);
        setFeedback({ type: "ready", text: "You can try again now." });
      }
    };
    updateRemaining();
    const interval = setInterval(updateRemaining, 250);
    return () => clearInterval(interval);
  }, [retryDeadlineMs]);

  async function sendPayload(payloadText, clearInput = false) {
    if (!payloadText || sending || remainingSecs > 0) return;
    setFeedback(null);
    setSending(true);
    try {
      const res = await api.sendChat(matchId, token, payloadText);
      onMessagePosted(res.message);
      if (clearInput) setText("");
      setRetryDeadlineMs(null);
      setRemainingSecs(0);
    } catch (err) {
      if (err.status === 401) {
        clearSession(err.message || "Your session expired. Please sign in again.");
        return;
      }
      if ((err.status === 429 || err.status === 503) && err.retryAfterMs > 0) {
        const deadline = Date.now() + err.retryAfterMs;
        setRetryDeadlineMs(deadline);
        setRemainingSecs(getRemainingSeconds(deadline, Date.now()));
        setFeedback({
          type: "cooldown",
          baseText: err.status === 429 ? "Too many attempts." : "Chat moderation is temporarily busy.",
          text: err.message || "Please wait before trying again.",
        });
        return;
      }
      setFeedback({
        type: err.status === 422 ? "warning" : "error",
        text: err.message || "Could not send message.",
      });
    } finally {
      setSending(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    await sendPayload(trimmed, true);
  }

  async function handleSendSticker(stickerId) {
    if (!STICKER_BY_ID[stickerId]) return;
    setPickerOpen(false);
    setRecentStickers(saveRecent(RECENT_STICKERS_KEY, stickerId));
    await sendPayload(encodeStickerToken(stickerId), false);
  }

  function handleInsertEmoji(char) {
    setText((prev) => (prev.length + char.length <= 300 ? `${prev}${char}` : prev));
    setRecentEmojis(saveRecent(RECENT_EMOJIS_KEY, char));
  }

  function openUnified(tab) {
    if (pickerOpen && pickerTab === tab) {
      setPickerOpen(false);
      return;
    }
    setPickerTab(tab);
    setPickerOpen(true);
  }

  async function handleLoadEarlier() {
    if (!messages.length || loadingMore) return;
    setLoadingMore(true);
    try {
      const oldestId = messages[0].id;
      const res = await api.chatHistory(matchId, { beforeId: oldestId, limit: 30 });
      const older = res.messages || [];
      if (older.length < 30) setHasMore(false);
      onPrependMessages(older);
    } catch {
      // Ignore transient pagination errors.
    } finally {
      setLoadingMore(false);
    }
  }

  const q = pickerSearch.trim().toLowerCase();
  const filteredEmojis = useMemo(
    () => (q ? GLOSSY_EMOJIS.filter((e) => e.name.includes(q) || e.char.includes(q)) : GLOSSY_EMOJIS),
    [q]
  );
  const filteredStickers = useMemo(
    () => (q ? CRICKET_STICKERS.filter((s) => s.label.toLowerCase().includes(q) || s.category.includes(q)) : CRICKET_STICKERS),
    [q]
  );
  const filteredEmotes = useMemo(
    () => (q ? GAMING_EMOTES.filter((s) => s.label.toLowerCase().includes(q) || s.badge.toLowerCase().includes(q)) : GAMING_EMOTES),
    [q]
  );

  const isCoolingDown = remainingSecs > 0;
  const feedbackText =
    feedback?.type === "cooldown" && isCoolingDown
      ? `${feedback.baseText} Try again in ${remainingSecs}s`
      : feedback?.text || "";

  return (
    <article className="card dash-card p3-card chat-arena-card" aria-label="Live fan chat">
      <div className="p3-card-header">
        <h3 className="table-title heading-with-icon" style={{ margin: 0 }}>
          <ChatIcon size={17} className="heading-icon" />
          <span>Live Fan Chat</span>
        </h3>
        <span className={`conn-pill conn-pill--${connectionStatus}`}>
          <span className="conn-dot" aria-hidden="true" />
          {connectionStatus}
        </span>
      </div>

      {hasMore && messages.length >= 20 && (
        <button
          type="button"
          className="link-btn"
          style={{ marginTop: 8, fontSize: "0.8rem", alignSelf: "flex-start" }}
          onClick={handleLoadEarlier}
          disabled={loadingMore}
        >
          {loadingMore ? "Loading…" : "Load earlier messages"}
        </button>
      )}

      <div className="chat-list" role="log" aria-live="polite" aria-relevant="additions">
        {messages.length === 0 ? (
          <p className="dash-sub" style={{ margin: "12px 0" }}>
            No approved messages yet. Tap a reaction or say hello!
          </p>
        ) : (
          messages.map((msg) => {
            const sticker = parseStickerToken(msg.text);
            return (
              <div
                key={msg.id}
                className={`chat-item ${msg.userId === user?.id ? "is-mine" : ""} ${sticker ? "has-sticker" : ""}`}
              >
                <div className="chat-item-head">
                  <span
                    className={`user-avatar ${getAvatarTone(msg.authorName || msg.userId)}`}
                    aria-hidden="true"
                  >
                    {getInitials(msg.authorName)}
                  </span>
                  <span className="chat-author">{msg.authorName}</span>
                </div>
                {sticker ? (
                  <div className="chat-sticker-inline" title={sticker.label}>
                    <CricketStickerArt sticker={sticker} size={42} />
                  </div>
                ) : (
                  <span className="chat-text">{msg.text}</span>
                )}
              </div>
            );
          })
        )}
      </div>

      {feedback && (
        <div
          className={`alert ${feedback.type === "ready" ? "alert--success" : ""}`}
          role={feedback.type === "ready" ? "status" : "alert"}
          style={{ marginTop: 10 }}
        >
          {feedbackText}
        </div>
      )}

      {/* Graphical Quick Reaction Row (32px artwork, >=44px touch targets) */}
      <div className="quick-gfx-row" aria-label="Quick cricket reactions">
        {QUICK_REACTIONS.map((rx) => {
          const stk = STICKER_BY_ID[rx.id];
          if (!stk) return null;
          return (
            <button
              key={rx.id}
              type="button"
              className="quick-gfx-btn"
              onClick={() => handleSendSticker(rx.id)}
              disabled={sending || isCoolingDown}
              aria-label={`Send ${stk.label}`}
              title={stk.label}
            >
              <CricketStickerArt sticker={stk} size={32} />
            </button>
          );
        })}
      </div>

      {/* Unified 3-Tab Graphical Picker */}
      {pickerOpen && (
        <div className="picker-popover card" role="dialog" aria-label="Emoji and sticker picker">
          <div className="picker-tabs">
            <button
              type="button"
              className={`picker-tab ${pickerTab === "emojis" ? "is-active" : ""}`}
              onClick={() => setPickerTab("emojis")}
            >
              3D Emojis
            </button>
            <button
              type="button"
              className={`picker-tab ${pickerTab === "stickers" ? "is-active" : ""}`}
              onClick={() => setPickerTab("stickers")}
            >
              Cricket Stickers
            </button>
            <button
              type="button"
              className={`picker-tab ${pickerTab === "emotes" ? "is-active" : ""}`}
              onClick={() => setPickerTab("emotes")}
            >
              Gaming Emotes
            </button>
          </div>

          <input
            type="search"
            className="picker-search"
            placeholder="Search icons…"
            value={pickerSearch}
            onChange={(e) => setPickerSearch(e.target.value)}
            aria-label="Search emojis and stickers"
          />

          {pickerTab === "emojis" && (
            <>
              {recentEmojis.length > 0 && !q && (
                <div className="emoji-section">
                  <span className="profile-label">Recent</span>
                  <div className="emoji-grid">
                    {recentEmojis.map((ch) => (
                      <button key={ch} type="button" className="emoji-btn emoji-glossy" onClick={() => handleInsertEmoji(ch)}>
                        {ch}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="emoji-grid">
                {filteredEmojis.map((em) => (
                  <button
                    key={em.char}
                    type="button"
                    className="emoji-btn emoji-glossy"
                    title={em.name}
                    onClick={() => handleInsertEmoji(em.char)}
                  >
                    {em.char}
                  </button>
                ))}
              </div>
            </>
          )}

          {pickerTab === "stickers" && (
            <>
              {recentStickers.length > 0 && !q && (
                <div className="emoji-section">
                  <span className="profile-label">Recent</span>
                  <div className="gfx-picker-grid">
                    {recentStickers.map((id) => {
                      const stk = STICKER_BY_ID[id];
                      return stk ? (
                        <button
                          key={id}
                          type="button"
                          className="gfx-picker-btn"
                          title={stk.label}
                          aria-label={stk.label}
                          onClick={() => handleSendSticker(id)}
                        >
                          <CricketStickerArt sticker={stk} size={38} />
                        </button>
                      ) : null;
                    })}
                  </div>
                </div>
              )}
              <div className="gfx-picker-grid">
                {filteredStickers.map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    className="gfx-picker-btn"
                    title={stk.label}
                    aria-label={stk.label}
                    onClick={() => handleSendSticker(stk.id)}
                  >
                    <CricketStickerArt sticker={stk} size={38} />
                  </button>
                ))}
              </div>
            </>
          )}

          {pickerTab === "emotes" && (
            <div className="gfx-picker-grid">
              {filteredEmotes.map((stk) => (
                <button
                  key={stk.id}
                  type="button"
                  className="gfx-picker-btn"
                  title={stk.label}
                  aria-label={stk.label}
                  onClick={() => handleSendSticker(stk.id)}
                >
                  <CricketStickerArt sticker={stk} size={38} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <form className="chat-form chat-form--enhanced" onSubmit={handleSubmit}>
        <button
          type="button"
          className={`picker-trigger-btn ${pickerOpen && pickerTab === "stickers" ? "is-open" : ""}`}
          onClick={() => openUnified("stickers")}
          aria-label="Open cricket stickers"
          title="Cricket Stickers"
        >
          <CricketStickerArt sticker={STICKER_BY_ID.six} size={24} />
        </button>
        <button
          type="button"
          className={`picker-trigger-btn ${pickerOpen && pickerTab === "emojis" ? "is-open" : ""}`}
          onClick={() => openUnified("emojis")}
          aria-label="Open 3D emojis"
          title="3D Emojis"
        >
          😀
        </button>
        <label htmlFor="fan-chat-input" className="sr-only">
          Chat message
        </label>
        <input
          id="fan-chat-input"
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Cheer your team…"
          maxLength={300}
          disabled={sending}
        />
        <button
          type="submit"
          className="icon-btn icon-btn--accent"
          disabled={sending || isCoolingDown || !text.trim()}
        >
          {sending ? "…" : isCoolingDown ? `${remainingSecs}s` : "Send"}
        </button>
      </form>
      <p className="dash-sub" style={{ marginTop: 6, fontSize: "0.74rem" }}>
        Max 5 messages every 10s. Text is AI-moderated; fan reactions never affect match scores.
      </p>
    </article>
  );
}
