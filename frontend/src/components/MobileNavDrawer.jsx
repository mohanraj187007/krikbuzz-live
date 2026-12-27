import { useEffect, useState } from "react";
import krikbuzzLogoImg from "../assets/krikbuzz-logo.png";
import {
  AnalyticsIcon,
  BroadcastIcon,
  ChatIcon,
  CloseIcon,
  DocumentIcon,
  GlobeIcon,
  MatchIcon,
  SparkleIcon,
  TargetIcon,
  TrophyIcon,
} from "./Icons.jsx";

const DRAWER_LINKS = [
  { id: "home", label: "Home", Icon: GlobeIcon },
  { id: "match", label: "Live Scores", Icon: BroadcastIcon },
  { id: "schedule", label: "Schedule", Icon: AnalyticsIcon },
  { id: "archives", label: "Archives", Icon: DocumentIcon },
  { id: "news", label: "News", Icon: DocumentIcon },
  { id: "series", label: "Series", Icon: TrophyIcon },
  { id: "teams", label: "Teams", Icon: GlobeIcon },
  { id: "videos", label: "Videos", Icon: MatchIcon },
  { id: "rankings", label: "Rankings", Icon: TrophyIcon },
];

const ARENA_SUB_LINKS = [
  { id: "predictions", label: "Predictions", Icon: TargetIcon },
  { id: "leaderboard", label: "Leaderboard", Icon: TrophyIcon },
  { id: "chat", label: "Fan Chat", Icon: ChatIcon },
  { id: "ask", label: "Ask the Match", Icon: SparkleIcon },
];

/**
 * Mobile-only sliding navigation drawer (< 768px).
 * Reuses existing navigation callbacks with zero duplicate routing logic.
 */
export default function MobileNavDrawer({
  open,
  activeView,
  onClose,
  onNavigateView,
  onNavigateSection,
}) {
  const [arenaOpen, setArenaOpen] = useState(true);

  // Lock background scroll while open & restore on close/unmount.
  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Close on Escape key.
  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  // Auto-close when resizing to tablet/desktop (>= 768px).
  useEffect(() => {
    if (!open) return undefined;
    function onResize() {
      if (window.innerWidth >= 768) onClose();
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open, onClose]);

  function handleSelectView(id) {
    onClose();
    onNavigateView(id);
  }

  function handleSelectArena(id) {
    onClose();
    onNavigateSection(id);
  }

  return (
    <div
      className={`mobile-drawer-root ${open ? "is-open" : ""}`}
      aria-hidden={!open}
    >
      <div className="mobile-drawer-backdrop" onClick={onClose} />

      <aside
        className="mobile-drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation menu"
      >
        <div className="mobile-drawer-header">
          <button
            type="button"
            className="mobile-drawer-brand"
            onClick={() => handleSelectView("home")}
          >
            <img src={krikbuzzLogoImg} alt="Krikbuzz Live" width="32" height="32" />
            <span>Krikbuzz Live</span>
          </button>
          <button
            type="button"
            className="mobile-drawer-close"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <CloseIcon size={20} />
          </button>
        </div>

        <nav className="mobile-drawer-nav" aria-label="Sidebar navigation">
          {DRAWER_LINKS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`mobile-drawer-item ${activeView === id ? "is-active" : ""}`}
              onClick={() => handleSelectView(id)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}

          <div className="mobile-drawer-divider" />

          <button
            type="button"
            className="mobile-drawer-item mobile-drawer-group-btn"
            aria-expanded={arenaOpen}
            onClick={() => setArenaOpen((v) => !v)}
          >
            <span className="mobile-drawer-group-label">
              <SparkleIcon size={18} />
              <span>AI Fan Arena</span>
            </span>
            <span className="mobile-drawer-caret" aria-hidden="true">
              {arenaOpen ? "▾" : "▸"}
            </span>
          </button>

          {arenaOpen && (
            <div className="mobile-drawer-submenu">
              {ARENA_SUB_LINKS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  className="mobile-drawer-subitem"
                  onClick={() => handleSelectArena(id)}
                >
                  <Icon size={16} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </nav>
      </aside>
    </div>
  );
}
