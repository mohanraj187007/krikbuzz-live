import { useEffect, useMemo, useRef, useState } from "react";
import stadiumImg from "../assets/cricket-arena-hero.jpg";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../lib/api.js";
import {
  DEMO_NEWS_ARTICLES,
  DEMO_VIDEOS,
  FALLBACK_HERO_IMG,
  isPlayableVideo,
  QUICK_ACCESS_LINKS,
} from "../lib/editorialContent.js";
import {
  buildSimulatedFixtures,
  computePointsTable,
  DOMESTIC_TEAMS,
  DOMESTIC_TOURNAMENTS,
  INTERNATIONAL_NATIONS,
  MATCH_CATEGORIES,
  POPULAR_TOURNAMENTS,
  T20_LEAGUES,
  U19_COMPETITIONS,
  WOMENS_COMPETITIONS,
} from "../lib/globalCricketCatalog.js";
import {
  mapDeliveryDisplayText,
  mapPlayerName,
  mapTeamDisplay,
  SIMULATED_VENUE,
} from "../lib/internationalTeams.js";
import { BellIcon, BroadcastIcon, GlobeIcon, SparkleIcon, TrophyIcon } from "./Icons.jsx";
import TeamBadge from "./TeamBadge.jsx";
import VideoPlayerModal from "./VideoPlayerModal.jsx";

function formatCountdown(targetIso, nowMs) {
  const diff = Math.max(0, Date.parse(targetIso) - nowMs);
  if (diff <= 0) return "Awaiting start";
  const totalSec = Math.floor(diff / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatShortTime(iso) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

const STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "live", label: "Live" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
];

export default function GlobalMatchHome({
  category = "all",
  onSelectCategory,
  liveMatchState,
  liveFeed = [],
  commentaryBySeq = {},
  connectionStatus = "connecting",
  onOpenMatch,
  onNavigateView,
  mode = "home",
}) {
  const { token, clearSession } = useAuth();
  const [statusTab, setStatusTab] = useState("all");
  const [tournamentFilter, setTournamentFilter] = useState("all");
  const [favOnly, setFavOnly] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [favorites, setFavorites] = useState([]);
  const [reminders, setReminders] = useState({});
  const [prefNotice, setPrefNotice] = useState("");
  const [expandedNewsId, setExpandedNewsId] = useState(null);
  const [activeVideo, setActiveVideo] = useState(null);
  const [showArrows, setShowArrows] = useState(false);
  const carouselRef = useRef(null);
  const notifiedRemindersRef = useRef(new Set());

  const simFixtures = useMemo(() => buildSimulatedFixtures(), []);
  const pointsRows = useMemo(() => computePointsTable(simFixtures), [simFixtures]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    api
      .getPreferences(token)
      .then((res) => {
        if (cancelled) return;
        setFavorites(res.favorites || []);
        const map = {};
        for (const r of res.reminders || []) map[r.matchId] = r.minutesBefore;
        setReminders(map);
      })
      .catch(() => {
        // Non-fatal before migrations 013/014.
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (window.Notification.permission !== "granted") return;
    for (const fx of simFixtures) {
      const mins = reminders[fx.id];
      if (!mins || fx.status !== "upcoming") continue;
      const msUntil = Date.parse(fx.startsAt) - nowMs;
      if (msUntil > 0 && msUntil <= mins * 60 * 1000 && !notifiedRemindersRef.current.has(fx.id)) {
        notifiedRemindersRef.current.add(fx.id);
        new window.Notification("Match Reminder — Krikbuzz Live", {
          body: `${fx.teamA.name} vs ${fx.teamB.name} (${fx.tournament}) starts soon.`,
          tag: `krikbuzz-rem-${fx.id}`,
        });
      }
    }
  }, [nowMs, reminders, simFixtures]);

  async function handleToggleFavorite(code) {
    setPrefNotice("");
    try {
      const res = await api.toggleFavoriteTeam(token, code);
      setFavorites(res.favorites || []);
    } catch (err) {
      if (err.status === 401) {
        clearSession(err.message);
        return;
      }
      setPrefNotice("Run `npm run migrate` to save favourite teams in MySQL.");
    }
  }

  async function handleSetReminder(matchId, minutesBefore) {
    setPrefNotice("");
    if (
      minutesBefore > 0 &&
      typeof window !== "undefined" &&
      "Notification" in window &&
      window.Notification.permission === "default"
    ) {
      await window.Notification.requestPermission();
    }
    try {
      const res = await api.setMatchReminder(token, matchId, minutesBefore);
      const map = {};
      for (const r of res.reminders || []) map[r.matchId] = r.minutesBefore;
      setReminders(map);
      setPrefNotice(
        minutesBefore > 0 ? `Reminder set (${minutesBefore} min before).` : "Reminder removed."
      );
    } catch (err) {
      if (err.status === 401) {
        clearSession(err.message);
        return;
      }
      setPrefNotice("Run `npm run migrate` to save match reminders in MySQL.");
    }
  }

  function handleQuickAccess(link) {
    if (link.favCode === "__FAV__") {
      setFavOnly((v) => !v);
      onSelectCategory("all");
      setTournamentFilter("all");
      return;
    }
    setFavOnly(false);
    onSelectCategory(link.category);
    setTournamentFilter(link.tournament);
    if (mode !== "home") onNavigateView("home");
  }

  function scrollCarousel(dir) {
    if (!carouselRef.current) return;
    carouselRef.current.scrollBy({ left: dir * 320, behavior: "smooth" });
  }

  function handleImgFallback(e) {
    if (e.currentTarget.dataset.fallbackApplied) return;
    e.currentTarget.dataset.fallbackApplied = "1";
    e.currentTarget.src = FALLBACK_HERO_IMG;
  }

  const score = liveMatchState?.score;
  const innings1 = liveMatchState?.innings1;
  const team1 = mapTeamDisplay(innings1?.battingTeamShortName || "MUM");
  const team2 = mapTeamDisplay(innings1?.bowlingTeamShortName || "CHE");
  const battingTeam = mapTeamDisplay(score?.battingTeamShortName || "MUM");
  const striker =
    liveMatchState?.currentBatters?.find((b) => b.onStrike) || liveMatchState?.currentBatters?.[0];
  const bowler = liveMatchState?.currentBowler || null;

  const topBatters = [...(liveMatchState?.battingScorecard || [])]
    .sort((a, b) => b.runs - a.runs || a.balls - b.balls)
    .slice(0, 3);
  const topBowlers = [...(liveMatchState?.bowlingScorecard || [])]
    .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)
    .slice(0, 3);

  const latestAi = liveFeed
    .map((b) => ({ ball: b, comm: commentaryBySeq[b.seq] }))
    .find((x) => x.comm?.status === "completed" && x.comm?.text);

  // Build unified carousel items (real live `demo` match first + simulated testing fixtures).
  const liveDemoCard = {
    id: "demo",
    category: "international",
    tournament: "International T20 Series",
    format: "T20I",
    teamA: { code: team1.code, name: team1.name },
    teamB: { code: team2.code, name: team2.name },
    venue: SIMULATED_VENUE,
    status: "live",
    isSimulated: true,
    isRealLive: true,
  };

  const allCarouselItems = [liveDemoCard, ...simFixtures].filter((fx) => {
    if (favOnly && !favorites.includes(fx.teamA.code) && !favorites.includes(fx.teamB.code)) {
      return false;
    }
    if (category !== "all" && fx.category !== category) return false;
    if (statusTab !== "all" && fx.status !== statusTab) return false;
    if (tournamentFilter !== "all" && fx.tournament !== tournamentFilter) return false;
    return true;
  });

  useEffect(() => {
    function measure() {
      const el = carouselRef.current;
      if (!el) {
        setShowArrows(false);
        return;
      }
      setShowArrows(el.scrollWidth > el.clientWidth + 4);
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [allCarouselItems.length, mode]);

  const upcomingFixtures = simFixtures.filter(
    (f) => f.status === "upcoming" && (category === "all" || f.category === category)
  );
  const completedFixtures = simFixtures.filter(
    (f) => f.status === "completed" && (category === "all" || f.category === category)
  );

  // --- Dedicated Page Views (Archives, News, Series, Teams, Videos, Rankings) ---
  if (mode === "news") {
    return (
      <div className="global-home">
        <div className="section-heading-row">
          <h1 className="section-title">Latest Cricket News</h1>
          <span className="status-pill status-pill--sim">DEMO ARTICLES</span>
        </div>
        <div className="news-page-grid">
          {DEMO_NEWS_ARTICLES.map((art) => (
            <article key={art.id} className="card news-feature-card">
              <img
                src={art.thumb}
                alt={art.alt || ""}
                className="news-card-img"
                loading="lazy"
                onError={handleImgFallback}
              />
              <div className="news-card-body">
                <span className="bmc-tournament">{art.category} · {art.publishedAt}</span>
                <h3>{art.title}</h3>
                <p>{art.summary}</p>
                <span className="news-source-tag">{art.source}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (mode === "videos") {
    return (
      <div className="global-home">
        <div className="section-heading-row">
          <h1 className="section-title">Match Videos &amp; Previews</h1>
          <span className="format-badge">6 Videos · 1 Active Player</span>
        </div>
        <div className="videos-six-grid">
          {DEMO_VIDEOS.map((vid) => (
            <article key={vid.id} className="card dash-card video-page-card">
              <div className="video-thumb-wrap">
                <img
                  src={vid.thumb}
                  alt={vid.alt || vid.title}
                  className="video-thumb-img"
                  loading="lazy"
                  onError={handleImgFallback}
                />
                <div className="video-thumb-overlay">
                  {isPlayableVideo(vid) ? (
                    <button
                      type="button"
                      className="video-play-btn"
                      onClick={() => setActiveVideo(vid)}
                      aria-label={`Play ${vid.title}`}
                    >
                      ▶
                    </button>
                  ) : (
                    <span className="format-badge format-badge--on-dark">
                      {vid.channelUrl ? "Official Channel" : "Preview coming soon"}
                    </span>
                  )}
                  <strong className="video-thumb-title">{vid.title}</strong>
                  <span className="format-badge format-badge--on-dark">
                    {vid.duration ? `${vid.duration} · ` : ""}{vid.category}
                  </span>
                </div>
              </div>
              <div className="video-card-meta">
                <div className="match-badges">
                  <span className="bmc-tournament">{vid.source || "Krikbuzz Live"}</span>
                  {vid.eventYear && <span className="format-badge">{vid.eventYear}</span>}
                  {vid.isSimulated && <span className="status-pill status-pill--sim">SIMULATED</span>}
                  {vid.isHistorical && <span className="status-pill status-pill--done">HISTORICAL</span>}
                </div>
                <strong>{vid.teams}</strong>
                <p>{vid.description}</p>
                {!isPlayableVideo(vid) && vid.channelUrl && (
                  <a
                    href={vid.channelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="kbl-link-btn"
                    style={{ marginTop: 4 }}
                  >
                    Visit Official Channel ↗
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
        <VideoPlayerModal video={activeVideo} onClose={() => setActiveVideo(null)} />
      </div>
    );
  }

  if (mode === "archives") {
    return (
      <div className="global-home">
        <div className="section-heading-row">
          <h1 className="section-title">Match Archives</h1>
          <span className="status-pill status-pill--sim">SIMULATED RESULTS</span>
        </div>
        <div className="match-card-grid">
          {completedFixtures.map((fx) => (
            <article key={fx.id} className="card broadcast-match-card">
              <div className="bmc-top">
                <span className="bmc-tournament">{fx.tournament} · {fx.format}</span>
                <span className="status-pill status-pill--done">COMPLETED</span>
              </div>
              <strong>{fx.teamA.name} vs {fx.teamB.name}</strong>
              <p className="bmc-result-text">{fx.resultText}</p>
              <span className="bmc-venue">{fx.venue}</span>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (mode === "rankings") {
    return (
      <div className="global-home">
        <div className="section-heading-row">
          <h1 className="section-title">Standings &amp; Live Match Leaders</h1>
          <span className="status-pill status-pill--sim">SIMULATED DATA</span>
        </div>
        <article className="card dash-card table-card rankings-table-card">
          <h3 className="table-title">Tournament Points Table (Demo Results)</h3>
          <div className="table-scroll">
            <table className="stats-table rankings-points-table">
              <thead>
                <tr>
                  <th>Team</th>
                  <th className="rankings-tourn-col">Tournament</th>
                  <th className="num">M</th>
                  <th className="num">W</th>
                  <th className="num">L</th>
                  <th className="num">Pts</th>
                  <th className="num">NRR</th>
                </tr>
              </thead>
              <tbody>
                {pointsRows.map((row) => (
                  <tr key={row.code}>
                    <td className="strong">
                      <span className="team-inline">
                        <TeamBadge teamCode={row.code} size={20} />
                        <span className="rankings-team-meta">
                          <span>{row.name}</span>
                          <span className="rankings-tourn-inline">{row.tournament}</span>
                        </span>
                      </span>
                    </td>
                    <td className="rankings-tourn-col">{row.tournament}</td>
                    <td className="num">{row.played}</td>
                    <td className="num">{row.won}</td>
                    <td className="num">{row.lost}</td>
                    <td className="num strong">{row.pts}</td>
                    <td className="num">{row.nrr > 0 ? `+${row.nrr.toFixed(2)}` : row.nrr.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
        <p className="dash-sub rankings-note">
          Official ICC team/player rankings are not loaded in this offline demo (no fabricated rankings shown).
        </p>
      </div>
    );
  }

  if (mode === "series") {
    return (
      <div className="global-home">
        <div className="section-heading-row">
          <h1 className="section-title">Cricket Series &amp; Leagues</h1>
          <span className="format-badge">Global Hub</span>
        </div>
        <div className="tournaments-grid">
          {POPULAR_TOURNAMENTS.map((t) => (
            <article key={t.id} className="card tournament-card" style={{ borderTopColor: t.accent }}>
              <span className="tournament-code" style={{ color: t.accent }}>{t.code}</span>
              <strong className="tournament-name">{t.name}</strong>
              <span className="tournament-sub">{t.subtitle}</span>
              {t.matchId && (
                <button type="button" className="icon-btn" style={{ marginTop: 10 }} onClick={() => onOpenMatch(t.matchId)}>
                  Open Live Match
                </button>
              )}
            </article>
          ))}
        </div>
        <div className="tournaments-grid">
          {T20_LEAGUES.map((lg) => (
            <article key={lg.id} className="card league-card" style={{ borderTopColor: lg.accent }}>
              <span className="tournament-code" style={{ color: lg.accent }}>{lg.code} · {lg.format}</span>
              <strong className="tournament-name">{lg.name}</strong>
              <div className="league-chips">
                {lg.teams.map((tm) => <span key={tm} className="mini-team-chip">{tm}</span>)}
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (mode === "teams") {
    return (
      <div className="global-home">
        <div className="section-heading-row">
          <h1 className="section-title">Global Cricket Teams</h1>
          <span className="format-badge">10 Nations + Domestic</span>
        </div>
        <div className="teams-grid">
          {INTERNATIONAL_NATIONS.map((n) => (
            <article key={n.code} className="card team-dir-card">
              <div className="team-dir-head">
                <TeamBadge teamCode={n.code} size={30} />
                <div>
                  <strong className="team-dir-name">{n.name}</strong>
                  <span className="team-dir-region">{n.code} · {n.region}</span>
                </div>
              </div>
              <button
                type="button"
                className={`follow-chip ${favorites.includes(n.code) ? "is-on" : ""}`}
                style={{ width: "fit-content" }}
                onClick={() => handleToggleFavorite(n.code)}
              >
                {favorites.includes(n.code) ? "★ Following" : "☆ Follow"}
              </button>
            </article>
          ))}
        </div>
        <div className="domestic-teams-row">
          {DOMESTIC_TEAMS.map((tm) => (
            <span key={tm.code} className="domestic-team-chip" style={{ borderColor: tm.accent }}>
              <strong>{tm.code}</strong> {tm.name}
            </span>
          ))}
        </div>
      </div>
    );
  }

  // --- Primary Homepage & Schedule View ---
  return (
    <div className="global-home kbl-editorial-page">
      {/* Compact Horizontal Match Carousel (3-4 cards on desktop, swipe on mobile) */}
      <section className="carousel-section" aria-label="Live and scheduled matches carousel">
        <div className="carousel-head-row">
          <div className="status-tabs" role="tablist" aria-label="Match status filter">
            {STATUS_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={statusTab === t.id}
                className={`status-tab-btn ${statusTab === t.id ? "is-active" : ""}`}
                onClick={() => setStatusTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className={`carousel-arrows ${showArrows ? "" : "is-hidden"}`}>
            <button type="button" className="carousel-arrow-btn" onClick={() => scrollCarousel(-1)} aria-label="Previous matches">
              ‹
            </button>
            <button type="button" className="carousel-arrow-btn" onClick={() => scrollCarousel(1)} aria-label="Next matches">
              ›
            </button>
          </div>
        </div>

        <div className="match-carousel-track" ref={carouselRef}>
          {allCarouselItems.length === 0 ? (
            <div className="card empty-fixture-card" style={{ minWidth: "100%" }}>
              <p>No matches found for this filter.</p>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setStatusTab("all");
                  setTournamentFilter("all");
                  setFavOnly(false);
                  onSelectCategory("all");
                }}
              >
                Reset Filters
              </button>
            </div>
          ) : (
            allCarouselItems.map((fx) => {
              const isLive = fx.isRealLive;
              return (
                <article key={fx.id} className={`card kbl-match-slide ${isLive ? "is-live-slide" : ""}`}>
                  <div className="kbl-slide-top">
                    <span className="kbl-slide-tourn">{fx.tournament} · {fx.format}</span>
                    <span
                      className={`status-pill ${
                        fx.status === "live"
                          ? "status-pill--live"
                          : fx.status === "upcoming"
                            ? "status-pill--upcoming"
                            : "status-pill--done"
                      }`}
                    >
                      {fx.status.toUpperCase()}
                    </span>
                  </div>

                  <div className="kbl-slide-teams">
                    <div className="bmc-team-row">
                      <span className="team-inline">
                        <TeamBadge teamCode={fx.teamA.code} size={20} />
                        <strong>{fx.teamA.code}</strong>
                      </span>
                      <span className="bmc-score">
                        {isLive && score && battingTeam.code === fx.teamA.code
                          ? `${score.runs}/${score.wickets} (${score.overs})`
                          : isLive && innings1?.battingTeamShortName === "MUM" && liveMatchState?.currentInnings === 2
                            ? `${innings1.runs}/${innings1.wickets}`
                            : "—"}
                      </span>
                    </div>
                    <div className="bmc-team-row">
                      <span className="team-inline">
                        <TeamBadge teamCode={fx.teamB.code} size={20} />
                        <strong>{fx.teamB.code}</strong>
                      </span>
                      <span className="bmc-score">
                        {isLive && score && battingTeam.code === fx.teamB.code
                          ? `${score.runs}/${score.wickets} (${score.overs})`
                          : isLive && innings1?.battingTeamShortName === "CHE" && liveMatchState?.currentInnings === 2
                            ? `${innings1.runs}/${innings1.wickets}`
                            : "—"}
                      </span>
                    </div>
                  </div>

                  <div className="kbl-slide-meta">
                    {isLive ? (
                      <span className="kbl-live-note">
                        Live Match Centre · {connectionStatus === "live" ? "Active" : connectionStatus}
                      </span>
                    ) : fx.status === "upcoming" ? (
                      <span className="kbl-countdown-inline">
                        {formatShortTime(fx.startsAt)} · {formatCountdown(fx.startsAt, nowMs)}
                      </span>
                    ) : (
                      <span className="kbl-result-inline">{fx.resultText}</span>
                    )}
                  </div>

                  <div className="kbl-slide-footer">
                    <span className="status-pill status-pill--sim">SIMULATED</span>
                    {isLive ? (
                      <button type="button" className="kbl-slide-cta" onClick={() => onOpenMatch("demo")}>
                        View Match
                      </button>
                    ) : fx.status === "upcoming" ? (
                      <select
                        aria-label={`Remind me for ${fx.teamA.code} vs ${fx.teamB.code}`}
                        className="kbl-rem-mini"
                        value={reminders[fx.id] || 0}
                        onChange={(e) => handleSetReminder(fx.id, Number(e.target.value))}
                      >
                        <option value={0}>Remind Me</option>
                        <option value={15}>15m</option>
                        <option value={30}>30m</option>
                        <option value={60}>1h</option>
                      </select>
                    ) : (
                      <button type="button" className="kbl-slide-cta is-subtle" onClick={() => onNavigateView("archives")}>
                        Archive
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>

      {/* Category Pills + Quick Access Strip */}
      <div className="kbl-bars-stack">
        <div className="category-strip" role="tablist" aria-label="Cricket categories">
          {MATCH_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id && !favOnly}
              className={`category-pill ${category === cat.id && !favOnly ? "is-active" : ""}`}
              onClick={() => {
                setFavOnly(false);
                setTournamentFilter("all");
                onSelectCategory(cat.id);
              }}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="quick-access-bar" aria-label="Quick access shortcuts">
          <span className="qa-label">Quick Access</span>
          {QUICK_ACCESS_LINKS.map((qa) => (
            <button
              key={qa.id}
              type="button"
              className={`qa-chip ${qa.favCode === "__FAV__" && favOnly ? "is-active" : ""}`}
              onClick={() => handleQuickAccess(qa)}
            >
              {qa.label}
            </button>
          ))}
        </div>
      </div>

      {prefNotice && (
        <div className="alert" role="status" style={{ padding: "8px 14px" }}>
          {prefNotice}
        </div>
      )}

      {/* Three-Column Editorial Homepage (22% | 50% | 28%) */}
      <div className="kbl-editorial-grid">
        {/* LEFT COLUMN (22%) — Latest Cricket News */}
        <aside className="card kbl-col-card kbl-left-col" aria-label="Latest cricket news">
          <div className="kbl-col-header">
            <h2>Latest News</h2>
            <span className="status-pill status-pill--sim">DEMO</span>
          </div>

          <ul className="kbl-news-list">
            {DEMO_NEWS_ARTICLES.map((art) => (
              <li key={art.id} className="kbl-news-item">
                <button
                  type="button"
                  className="kbl-news-btn"
                  onClick={() => setExpandedNewsId(expandedNewsId === art.id ? null : art.id)}
                >
                  <img
                    src={art.thumb}
                    alt={art.alt || ""}
                    className="kbl-news-thumb"
                    loading="lazy"
                    onError={handleImgFallback}
                  />
                  <div className="kbl-news-text">
                    <strong>{art.title}</strong>
                    <span>{art.publishedAt}</span>
                  </div>
                </button>
                {expandedNewsId === art.id && (
                  <p className="kbl-news-expand">{art.summary}</p>
                )}
              </li>
            ))}
          </ul>

          <button type="button" className="icon-btn kbl-full-btn" onClick={() => onNavigateView("news")}>
            View All News
          </button>
        </aside>

        {/* CENTRE COLUMN (50%) — Featured Match, AI Insights & Upcoming */}
        <div className="kbl-centre-col">
          <article className="card kbl-featured-story">
            <div className="kbl-story-hero">
              <img src={stadiumImg} alt="Wankhede Stadium under lights" className="kbl-story-img" />
              <div className="kbl-story-overlay">
                <div className="match-badges">
                  <span className="status-pill status-pill--live">LIVE</span>
                  <span className="demo-badge">SIMULATED</span>
                  <span className="format-badge format-badge--on-dark">Live Match Centre</span>
                </div>
                <h1 className="kbl-story-title">
                  {team1.name} vs {team2.name} — T20I at Wankhede
                </h1>
                {score && (
                  <p className="kbl-story-score">
                    <strong>{battingTeam.code} {score.runs}/{score.wickets}</strong> ({score.overs} ov) · CRR {score.runRate}
                    {striker ? ` · ${mapPlayerName(striker.id, striker.name)} ${striker.runs}(${striker.balls})` : ""}
                    {bowler ? ` · ${mapPlayerName(bowler.id, bowler.name)} ${bowler.wickets}/${bowler.runsConceded}` : ""}
                  </p>
                )}
                <div className="kbl-story-actions">
                  <button type="button" className="btn-primary-broadcast" onClick={() => onOpenMatch("demo")}>
                    View Match
                  </button>
                </div>
              </div>
            </div>

            <div className="kbl-story-insight">
              <div className="kbl-insight-head">
                <SparkleIcon size={15} className="heading-icon is-cyan-icon" />
                <strong>AI Match Insight</strong>
              </div>
              <p>
                {latestAi
                  ? mapDeliveryDisplayText(latestAi.comm.text)
                  : score
                    ? `${battingTeam.name} stand at ${score.runs}/${score.wickets} after ${score.overs} overs. Open Live Match Centre for grounded Ask the Match and full commentary.`
                    : "Connecting to live match feed…"}
              </p>
            </div>
          </article>

          {/* Compact Upcoming Highlights inside Centre */}
          <article className="card kbl-col-card">
            <div className="kbl-col-header">
              <h2>Upcoming Simulated Fixtures</h2>
              <button type="button" className="kbl-link-btn" onClick={() => onNavigateView("schedule")}>
                Full Schedule →
              </button>
            </div>
            <div className="kbl-upcoming-rows">
              {upcomingFixtures.slice(0, 4).map((fx) => (
                <div key={fx.id} className="kbl-upcoming-row">
                  <div>
                    <span className="kbl-up-tourn">{fx.tournament} · {fx.format}</span>
                    <strong>{fx.teamA.name} vs {fx.teamB.name}</strong>
                    <span className="kbl-up-venue">{fx.venue}</span>
                  </div>
                  <div className="kbl-up-right">
                    <span className="countdown-timer">{formatCountdown(fx.startsAt, nowMs)}</span>
                    <button
                      type="button"
                      className={`follow-chip ${favorites.includes(fx.teamA.code) ? "is-on" : ""}`}
                      onClick={() => handleToggleFavorite(fx.teamA.code)}
                    >
                      {favorites.includes(fx.teamA.code) ? "★ Followed" : "☆ Follow"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </article>

          {/* Compact Category Directories */}
          <article className="card kbl-col-card">
            <div className="kbl-col-header">
              <h2>Global Tournaments</h2>
              <button type="button" className="kbl-link-btn" onClick={() => onNavigateView("series")}>
                View All →
              </button>
            </div>
            <div className="kbl-mini-cat-grid">
              {[...T20_LEAGUES.slice(0, 3), ...DOMESTIC_TOURNAMENTS.slice(0, 1), ...WOMENS_COMPETITIONS.slice(0, 1), ...U19_COMPETITIONS.slice(0, 1)].map((t) => (
                <div key={t.id} className="kbl-mini-cat-tile" style={{ borderLeftColor: t.accent }}>
                  <strong>{t.code}</strong>
                  <span>{t.name}</span>
                </div>
              ))}
            </div>
          </article>
        </div>

        {/* RIGHT COLUMN (28%) — Videos, Live Leaders & Standings */}
        <aside className="kbl-right-col" aria-label="Videos and rankings">
          <article className="card kbl-col-card">
            <div className="kbl-col-header">
              <h2>Featured Videos</h2>
              <button type="button" className="kbl-link-btn" onClick={() => onNavigateView("videos")}>
                All →
              </button>
            </div>
            <div className="kbl-video-stack">
              {DEMO_VIDEOS.slice(0, 3).map((vid) => (
                <div key={vid.id} className="kbl-vid-card">
                  {isPlayableVideo(vid) ? (
                    <button
                      type="button"
                      className="kbl-vid-thumb-btn"
                      onClick={() => setActiveVideo(vid)}
                      aria-label={`Play ${vid.title}`}
                    >
                      <img
                        src={vid.thumb}
                        alt={vid.alt || vid.title}
                        loading="lazy"
                        onError={handleImgFallback}
                      />
                      <span className="kbl-vid-play">▶</span>
                      {vid.duration && <span className="kbl-vid-dur">{vid.duration}</span>}
                    </button>
                  ) : (
                    <div className="kbl-vid-thumb-btn" aria-label="Preview coming soon">
                      <img
                        src={vid.thumb}
                        alt={vid.alt || vid.title}
                        loading="lazy"
                        onError={handleImgFallback}
                      />
                    </div>
                  )}
                  <strong className="kbl-vid-title">{vid.title}</strong>
                </div>
              ))}
            </div>
          </article>

          <article className="card kbl-col-card">
            <div className="kbl-col-header">
              <h2>Live Leaders</h2>
              <span className="status-pill status-pill--live">LIVE</span>
            </div>
            {topBatters.length === 0 ? (
              <p className="dash-sub" style={{ margin: 0 }}>Waiting for live stats…</p>
            ) : (
              <div className="kbl-leaders-box">
                <span className="profile-label">Top Batters</span>
                {topBatters.map((b) => (
                  <div key={b.id} className="kbl-leader-row">
                    <span>{mapPlayerName(b.id, b.name)}</span>
                    <strong>{b.runs} ({b.balls})</strong>
                  </div>
                ))}
                <span className="profile-label" style={{ marginTop: 8 }}>Top Bowlers</span>
                {topBowlers.map((b) => (
                  <div key={b.id} className="kbl-leader-row">
                    <span>{mapPlayerName(b.id, b.name)}</span>
                    <strong>{b.wickets}/{b.runsConceded}</strong>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="card kbl-col-card">
            <div className="kbl-col-header">
              <h2>Points Table (Demo)</h2>
              <button type="button" className="kbl-link-btn" onClick={() => onNavigateView("rankings")}>
                Full →
              </button>
            </div>
            <div className="kbl-mini-table">
              {pointsRows.slice(0, 4).map((r) => (
                <div key={r.code} className="kbl-leader-row">
                  <span className="team-inline">
                    <TeamBadge teamCode={r.code} size={18} />
                    <span>{r.code}</span>
                  </span>
                  <strong>{r.pts} pts · {r.nrr > 0 ? `+${r.nrr.toFixed(2)}` : r.nrr.toFixed(2)}</strong>
                </div>
              ))}
            </div>
          </article>
        </aside>
      </div>

      <VideoPlayerModal video={activeVideo} onClose={() => setActiveVideo(null)} />
    </div>
  );
}
