/**
 * Editorial & preview video catalog for Krikbuzz Live (6 configured YouTube embeds).
 * Only cards with a valid `youtubeId` or `videoUrl` render a playable button.
 */
import stadiumImg from "../assets/cricket-arena-hero.jpg";

export const FALLBACK_HERO_IMG = stadiumImg;

export function isPlayableVideo(vid) {
  if (!vid) return false;
  return Boolean(
    (vid.videoType === "youtube" && vid.youtubeId) ||
    (vid.videoType === "mp4" && vid.videoUrl)
  );
}

export const QUICK_ACCESS_LINKS = [
  { id: "india_men", label: "India Men", category: "international", tournament: "International T20 Series", favCode: "IND" },
  { id: "india_women", label: "India Women", category: "women", tournament: "Women's Premier League", favCode: "IND-W" },
  { id: "ipl", label: "IPL", category: "t20_leagues", tournament: "Indian Premier League", favCode: null },
  { id: "tnpl", label: "TNPL", category: "t20_leagues", tournament: "Tamil Nadu Premier League", favCode: null },
  { id: "world_cup", label: "World Cup", category: "u19", tournament: "Under-19 World Cup", favCode: null },
  { id: "favorites", label: "Favourite Teams", category: "all", tournament: "all", favCode: "__FAV__" },
];

export const DEMO_NEWS_ARTICLES = [
  {
    id: "demo-news-1",
    title: "IND vs AUS T20I: Powerplay pace and death-over execution under Wankhede lights",
    summary:
      "A tactical look at how our simulated Wankhede T20I engine models scoring rates, strike rotation, and wicket pressure across 20 overs.",
    source: "Krikbuzz Live Demo Desk",
    publishedAt: "Demo Feature · Today",
    category: "International",
    thumb: "/images/news/cover-drive.jpg",
    alt: "Cricket batsman playing a cover drive under stadium floodlights",
    isDemo: true,
  },
  {
    id: "demo-news-2",
    title: "Pace attack impact: How wickets shift momentum inside the middle overs",
    summary:
      "Fast bowlers in our simulation rotate overs consistently, conceding extras realistically while testing batter strike rotation.",
    source: "Krikbuzz Live Demo Desk",
    publishedAt: "Demo Guide · Today",
    category: "Bowling Analysis",
    thumb: "/images/news/fast-bowler.jpg",
    alt: "Cricket fast bowler mid-delivery releasing a red leather ball",
    isDemo: true,
  },
  {
    id: "demo-news-3",
    title: "Stump-shattering moments: Tracking every wicket and over prediction lock",
    summary:
      "Every unstarted over opens for prediction and locks strictly on its first delivery — including wides and no-balls. Exact hits earn 10 points.",
    source: "Krikbuzz Live Demo Desk",
    publishedAt: "Demo Tech · Today",
    category: "AI Fan Arena",
    thumb: "/images/news/stumps-wicket.jpg",
    alt: "Cricket stumps shattering with glowing bails under night lights",
    isDemo: true,
  },
  {
    id: "demo-news-4",
    title: "Global Match Hub: International, T20 Leagues, Domestic, Women & U19",
    summary:
      "Browse simulated demo fixtures across IPL, TNPL, Ranji Trophy, WPL, WBBL, and Under-19 tournaments with live countdown timers.",
    source: "Krikbuzz Live Demo Desk",
    publishedAt: "Demo Update · Today",
    category: "Global Cricket",
    thumb: "/images/news/pitch-equipment.jpg",
    alt: "Red leather cricket ball and wooden bat resting on a floodlit green pitch",
    isDemo: true,
  },
];

export const DEMO_VIDEOS = [
  {
    id: "vid-espn-aus-ind-2026",
    title: "Australia vs India – T20 World Cup Preview 2026",
    teams: "Australia vs India",
    source: "ESPNcricinfo",
    eventYear: "2026",
    category: "International",
    description: "Official ESPNcricinfo YouTube preview embedded directly inside Krikbuzz Live.",
    duration: null,
    isSimulated: false,
    isHistorical: false,
    thumb: "https://i.ytimg.com/vi/A5YjQ3gEW0M/hqdefault.jpg",
    alt: "Australia vs India T20 World Cup Preview 2026 thumbnail",
    videoType: "youtube",
    videoUrl: "https://www.youtube.com/watch?v=A5YjQ3gEW0M",
    youtubeId: "A5YjQ3gEW0M",
    channelUrl: "https://www.youtube.com/watch?v=A5YjQ3gEW0M",
    statusText: "Official ESPNcricinfo preview video.",
  },
  {
    id: "vid-ind-aus-t20-preview",
    title: "India vs Australia T20 Preview",
    teams: "India vs Australia",
    source: "YouTube",
    eventYear: "T20 Preview",
    category: "International",
    description: "Pre-match preview video embedded via YouTube privacy-enhanced player.",
    duration: null,
    isSimulated: false,
    isHistorical: false,
    thumb: "https://i.ytimg.com/vi/cXlbBIKzWrM/hqdefault.jpg",
    alt: "India vs Australia T20 Preview thumbnail",
    videoType: "youtube",
    videoUrl: "https://www.youtube.com/watch?v=cXlbBIKzWrM",
    youtubeId: "cXlbBIKzWrM",
    channelUrl: "https://www.youtube.com/watch?v=cXlbBIKzWrM",
    statusText: "India vs Australia T20 preview video.",
  },
  {
    id: "vid-domestic-sheffield-shield",
    title: "Domestic Cricket – Sheffield Shield Bowling Highlights",
    teams: "Sheffield Shield",
    source: "YouTube",
    eventYear: "Highlights",
    category: "Domestic",
    description: "Domestic first-class bowling highlights embedded directly inside Krikbuzz Live.",
    duration: null,
    isSimulated: false,
    isHistorical: true,
    thumb: "https://i.ytimg.com/vi/DSlqWxvb58E/hqdefault.jpg",
    alt: "Sheffield Shield Bowling Highlights thumbnail",
    videoType: "youtube",
    videoUrl: "https://www.youtube.com/watch?v=DSlqWxvb58E",
    youtubeId: "DSlqWxvb58E",
    channelUrl: "https://www.youtube.com/watch?v=DSlqWxvb58E",
    statusText: "Sheffield Shield bowling highlights.",
  },
  {
    id: "vid-womens-cricket-preview",
    title: "Women's Cricket Preview",
    teams: "Women's Cricket",
    source: "YouTube",
    eventYear: "Preview",
    category: "Women",
    description: "Women's cricket preview embedded directly inside Krikbuzz Live.",
    duration: null,
    isSimulated: false,
    isHistorical: false,
    thumb: "https://i.ytimg.com/vi/kbHEZsSykUc/hqdefault.jpg",
    alt: "Women's Cricket Preview thumbnail",
    videoType: "youtube",
    videoUrl: "https://www.youtube.com/watch?v=kbHEZsSykUc",
    youtubeId: "kbHEZsSykUc",
    channelUrl: "https://www.youtube.com/watch?v=kbHEZsSykUc",
    statusText: "Women's cricket preview video.",
  },
  {
    id: "vid-bbl-preview",
    title: "Big Bash League Preview",
    teams: "Big Bash League (BBL)",
    source: "YouTube",
    eventYear: "Preview",
    category: "T20 Leagues",
    description: "Big Bash League preview embedded directly inside Krikbuzz Live.",
    duration: null,
    isSimulated: false,
    isHistorical: false,
    thumb: "https://i.ytimg.com/vi/lGPLutGIzJ8/hqdefault.jpg",
    alt: "Big Bash League Preview thumbnail",
    videoType: "youtube",
    videoUrl: "https://www.youtube.com/watch?v=lGPLutGIzJ8",
    youtubeId: "lGPLutGIzJ8",
    channelUrl: "https://www.youtube.com/watch?v=lGPLutGIzJ8",
    statusText: "Big Bash League preview video.",
  },
  {
    id: "vid-u19-wc-preview",
    title: "Under-19 Cricket World Cup Preview",
    teams: "ICC Under-19 Cricket World Cup",
    source: "YouTube",
    eventYear: "Preview",
    category: "Under-19",
    description: "Under-19 World Cup preview embedded directly inside Krikbuzz Live.",
    duration: null,
    isSimulated: false,
    isHistorical: false,
    thumb: "https://i.ytimg.com/vi/AMX5esTRguc/hqdefault.jpg",
    alt: "Under-19 Cricket World Cup Preview thumbnail",
    videoType: "youtube",
    videoUrl: "https://www.youtube.com/watch?v=AMX5esTRguc",
    youtubeId: "AMX5esTRguc",
    channelUrl: "https://www.youtube.com/watch?v=AMX5esTRguc",
    statusText: "Under-19 Cricket World Cup preview video.",
  },
];
