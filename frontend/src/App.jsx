import { useEffect, useRef, useState } from "react";
import krikbuzzLogoImg from "./assets/krikbuzz-logo.png";
import AuthPage from "./components/AuthPage.jsx";
import DashboardPage from "./components/DashboardPage.jsx";
import { NAV_ICONS } from "./lib/navIcons.js";
import {
  BellIcon,
  ChatIcon,
  GlobeIcon,
  MatchIcon,
  MenuIcon,
  MoonIcon,
  SunIcon,
  TargetIcon,
  TrophyIcon,
  getAvatarTone,
  getInitials,
} from "./components/Icons.jsx";
import MobileNavDrawer from "./components/MobileNavDrawer.jsx";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import { useTheme } from "./hooks/useTheme.js";
import { api } from "./lib/api.js";

function ProfileMenu() {
  const { token, user, clearSession } = useAuth();
  const [open, setOpen] = useState(false);
  const [adminState, setAdminState] = useState({ status: "idle", message: "" });
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function onDocClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    }
    function onKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function verifyAdmin() {
    setAdminState({ status: "loading", message: "" });
    try {
      const res = await api.adminCheck(token);
      setAdminState({ status: "verified", message: res?.message || "Admin access verified." });
    } catch (err) {
      if (err.status === 401) {
        clearSession(err.message || "Your session expired. Please sign in again.");
        return;
      }
      setAdminState({ status: "denied", message: err.message || "Admin access denied." });
    }
  }

  return (
    <div className="profile-menu-wrap" ref={menuRef}>
      <button
        type="button"
        className="icon-btn profile-trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${user?.name || "user"}`}
      >
        <span className={`avatar-dot ${getAvatarTone(user?.name || user?.id)}`} aria-hidden="true">
          {getInitials(user?.name || "U")}
        </span>
        <span className="profile-trigger-name">{user?.name?.split(" ")[0] || "Account"}</span>
      </button>

      {open && (
        <div className="profile-popover card" role="menu" aria-label="Account details">
          <div className="popover-identity">
            <strong className="popover-name">{user?.name}</strong>
            <span className="popover-email">{user?.email}</span>
            <span
              className={`role-pill ${user?.role === "admin" ? "role-pill--admin" : ""}`}
              style={{ width: "fit-content", marginTop: 6, fontSize: "0.68rem", padding: "3px 9px" }}
            >
              {user?.role}
            </span>
          </div>

          {user?.role === "admin" && (
            <div className="popover-admin">
              <button
                type="button"
                className="icon-btn"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={verifyAdmin}
                disabled={adminState.status === "loading"}
              >
                {adminState.status === "loading" ? "Checking…" : "Verify admin access"}
              </button>
              {adminState.message && (
                <p
                  className={`popover-status ${adminState.status === "verified" ? "is-ok" : "is-err"}`}
                  role="status"
                >
                  {adminState.message}
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            className="icon-btn icon-btn--accent"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={() => {
              setOpen(false);
              clearSession("");
            }}
          >
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

function ArenaDropdown({ onNavigateSection }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function onClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function pick(id) {
    setOpen(false);
    onNavigateSection(id);
  }

  return (
    <div className="arena-dropdown-wrap" ref={ref}>
      <button
        type="button"
        className={`nav-link nav-btn-reset ${open ? "is-active" : ""}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span>AI Fan Arena ▾</span>
      </button>
      {open && (
        <div className="arena-dropdown card" role="menu">
          <button type="button" role="menuitem" onClick={() => pick("predictions")}>
            <TargetIcon size={14} /> Predictions
          </button>
          <button type="button" role="menuitem" onClick={() => pick("leaderboard")}>
            <TrophyIcon size={14} /> Leaderboard
          </button>
          <button type="button" role="menuitem" onClick={() => pick("chat")}>
            <ChatIcon size={14} /> Fan Chat
          </button>
          <button type="button" role="menuitem" onClick={() => pick("ask")}>
            <MatchIcon size={14} /> Ask the Match
          </button>
        </div>
      )}
    </div>
  );
}

const PRIMARY_LINKS = [
  { id: "home", label: "Home" },
  { id: "match", label: "Live Scores" },
  { id: "schedule", label: "Schedule" },
  { id: "archives", label: "Archives" },
  { id: "news", label: "News" },
  { id: "series", label: "Series" },
  { id: "teams", label: "Teams" },
  { id: "videos", label: "Videos" },
  { id: "rankings", label: "Rankings" },
];

function AppContent() {
  const { isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [activeView, setActiveView] = useState("home");
  const [category, setCategory] = useState("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(
    typeof window !== "undefined" &&
      "Notification" in window &&
      window.Notification.permission === "granted"
  );

  function goView(view) {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function navigateToSection(sectionId) {
    setActiveView("match");
    window.setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }

  async function handleToggleNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (window.Notification.permission === "granted") {
      setNotifEnabled((prev) => !prev);
      return;
    }
    const perm = await window.Notification.requestPermission();
    setNotifEnabled(perm === "granted");
  }

  if (!isAuthenticated) {
    return <AuthPage theme={theme} />;
  }

  return (
    <div className="app-shell has-bottom-nav">
      <div className="ambient-glow" aria-hidden="true" />

      <header className="pill-header broadcast-navbar kbl-navbar-compact">
        <button
          type="button"
          className="icon-btn mobile-menu-trigger"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
        >
          <MenuIcon size={20} />
        </button>

        <button
          type="button"
          className="brand brand-link brand-btn-reset kbl-brand"
          onClick={() => goView("home")}
        >
          <img
            src={krikbuzzLogoImg}
            alt="Krikbuzz Live"
            width="34"
            height="34"
            className="navbar-logo-img"
            decoding="async"
          />
          <span className="brand-name">Krikbuzz Live</span>
        </button>

        <nav className="section-nav kbl-nav-scroll" aria-label="Global cricket navigation">
          {PRIMARY_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              className={`nav-link nav-btn-reset ${activeView === link.id ? "is-active" : ""}`}
              onClick={() => goView(link.id)}
            >
              <span>{link.label}</span>
            </button>
          ))}
          <ArenaDropdown onNavigateSection={navigateToSection} />
        </nav>

        <div className="header-actions kbl-header-actions">
          <button
            type="button"
            className={`icon-btn ${notifEnabled ? "is-notif-on" : ""}`}
            onClick={handleToggleNotifications}
            aria-label={notifEnabled ? "Wicket alerts enabled" : "Enable wicket alerts"}
            title={notifEnabled ? "Wicket alerts enabled" : "Enable wicket alerts"}
          >
            <BellIcon size={15} />
          </button>

          <button
            type="button"
            className="icon-btn theme-btn"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          >
            {theme === "dark" ? <SunIcon size={15} /> : <MoonIcon size={15} />}
          </button>

          <ProfileMenu />
        </div>
      </header>

      <main className="main-container kbl-main-wide">
        <DashboardPage
          activeView={activeView}
          category={category}
          onSelectCategory={setCategory}
          onOpenMatch={() => goView("match")}
          onNavigateView={goView}
          notifEnabled={notifEnabled}
        />
      </main>

      <footer className="kbl-footer">
        <div className="kbl-footer-inner">
          <div className="kbl-footer-col">
            <div className="kbl-footer-brand">
              <img src={krikbuzzLogoImg} alt="Krikbuzz Live" width="32" height="32" />
              <strong>Krikbuzz Live</strong>
            </div>
            <p>
              Real-time simulated international cricket platform with live scorecards,
              over predictions, moderated fan chat, and grounded AI match insights.
            </p>
          </div>

          <div className="kbl-footer-col">
            <h4>Quick Links</h4>
            <button type="button" onClick={() => goView("home")}>Home</button>
            <button type="button" onClick={() => goView("match")}>Live Scores</button>
            <button type="button" onClick={() => goView("schedule")}>Schedule</button>
            <button type="button" onClick={() => goView("news")}>News</button>
            <button type="button" onClick={() => goView("rankings")}>Rankings</button>
          </div>

          <div className="kbl-footer-col">
            <h4>Categories</h4>
            <button type="button" onClick={() => { setCategory("international"); goView("home"); }}>International</button>
            <button type="button" onClick={() => { setCategory("t20_leagues"); goView("home"); }}>T20 Leagues</button>
            <button type="button" onClick={() => { setCategory("domestic"); goView("home"); }}>Domestic</button>
            <button type="button" onClick={() => { setCategory("women"); goView("home"); }}>Women</button>
            <button type="button" onClick={() => { setCategory("u19"); goView("home"); }}>Under-19</button>
          </div>

          <div className="kbl-footer-col">
            <h4>Disclaimer</h4>
            <p>
              Simulated matches, demo articles, and test fixtures are clearly labelled.
              No real-world cricket scores or official board endorsements are claimed.
            </p>
            <span className="kbl-footer-copy">© {new Date().getFullYear()} Krikbuzz Live</span>
          </div>
        </div>
      </footer>

      <nav className="mobile-bottom-nav gaming-arena-bar" aria-label="Mobile navigation">
        <button
          type="button"
          className={`item ${activeView === "home" ? "on" : ""}`}
          aria-current={activeView === "home" ? "page" : undefined}
          onClick={() => {
            navigator.vibrate?.(10);
            goView("home");
          }}
        >
          <img alt="" src={NAV_ICONS.home} />
          <span>HOME</span>
        </button>

        <button
          type="button"
          className={`item ${activeView === "match" ? "on" : ""}`}
          aria-current={activeView === "match" ? "page" : undefined}
          onClick={() => {
            navigator.vibrate?.(10);
            goView("match");
          }}
        >
          <img alt="" src={NAV_ICONS.live} />
          <span>LIVE</span>
        </button>

        <button
          type="button"
          className="item fan"
          aria-label="Open Live Fan Chat directly"
          onClick={() => {
            navigator.vibrate?.(10);
            navigateToSection("chat");
          }}
        >
          <span className="orb">
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <path
                d="M10 8h28a6 6 0 016 6v15a6 6 0 01-6 6H23L12 43v-8h-2a6 6 0 01-6-6V14a6 6 0 016-6z"
                fill="#fff"
              />
              <g fill="#d97500">
                <circle cx="14" cy="22" r="3.2" />
                <circle cx="24" cy="22" r="3.2" />
                <circle cx="34" cy="22" r="3.2" />
              </g>
            </svg>
          </span>
          <span>FAN CHAT</span>
        </button>

        <button
          type="button"
          className={`item ${activeView === "news" ? "on" : ""}`}
          aria-current={activeView === "news" ? "page" : undefined}
          onClick={() => {
            navigator.vibrate?.(10);
            goView("news");
          }}
        >
          <img alt="" src={NAV_ICONS.news} />
          <span>NEWS</span>
        </button>

        <button
          type="button"
          className={`item ${activeView === "rankings" ? "on" : ""}`}
          aria-current={activeView === "rankings" ? "page" : undefined}
          onClick={() => {
            navigator.vibrate?.(10);
            goView("rankings");
          }}
        >
          <img alt="" src={NAV_ICONS.rankings} />
          <span>RANKINGS</span>
        </button>
      </nav>

      <MobileNavDrawer
        open={drawerOpen}
        activeView={activeView}
        onClose={() => setDrawerOpen(false)}
        onNavigateView={goView}
        onNavigateSection={navigateToSection}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
