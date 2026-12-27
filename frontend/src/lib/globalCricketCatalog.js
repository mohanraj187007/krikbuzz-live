/**
 * Global Cricket Platform Catalog (metadata only — zero fabricated live scores or schedules).
 * Only the primary backend match `demo` (India vs Australia, T20I) is live and simulated.
 */

export const MATCH_CATEGORIES = [
  { id: "all", label: "All Matches" },
  { id: "international", label: "International" },
  { id: "t20_leagues", label: "T20 Leagues" },
  { id: "domestic", label: "Domestic" },
  { id: "women", label: "Women" },
  { id: "u19", label: "Under-19" },
];

export const INTERNATIONAL_NATIONS = [
  { code: "IND", name: "India", region: "Asia", accent: "#2563EB", formats: ["T20I", "ODI", "Test"], live: true },
  { code: "AUS", name: "Australia", region: "Oceania", accent: "#FBBF24", formats: ["T20I", "ODI", "Test"], live: true },
  { code: "ENG", name: "England", region: "Europe", accent: "#EF4444", formats: ["T20I", "ODI", "Test"], live: false },
  { code: "SA", name: "South Africa", region: "Africa", accent: "#10B981", formats: ["T20I", "ODI", "Test"], live: false },
  { code: "NZ", name: "New Zealand", region: "Oceania", accent: "#64748B", formats: ["T20I", "ODI", "Test"], live: false },
  { code: "PAK", name: "Pakistan", region: "Asia", accent: "#059669", formats: ["T20I", "ODI", "Test"], live: false },
  { code: "SL", name: "Sri Lanka", region: "Asia", accent: "#1D4ED8", formats: ["T20I", "ODI", "Test"], live: false },
  { code: "AFG", name: "Afghanistan", region: "Asia", accent: "#3B82F6", formats: ["T20I", "ODI", "Test"], live: false },
  { code: "BAN", name: "Bangladesh", region: "Asia", accent: "#047857", formats: ["T20I", "ODI", "Test"], live: false },
  { code: "WI", name: "West Indies", region: "Caribbean", accent: "#7C2D12", formats: ["T20I", "ODI", "Test"], live: false },
];

export const T20_LEAGUES = [
  {
    id: "ipl",
    code: "IPL",
    name: "Indian Premier League",
    region: "India",
    format: "T20",
    accent: "#2563EB",
    teams: ["CSK", "MI", "RCB", "KKR", "SRH", "RR", "DC", "PBKS", "GT", "LSG"],
  },
  {
    id: "bbl",
    code: "BBL",
    name: "Big Bash League",
    region: "Australia",
    format: "T20",
    accent: "#10B981",
    teams: ["SCO", "SIX", "HEA", "STR", "STA", "REN", "HUR", "THU"],
  },
  {
    id: "psl",
    code: "PSL",
    name: "Pakistan Super League",
    region: "Pakistan",
    format: "T20",
    accent: "#059669",
    teams: ["LQ", "IU", "MS", "PZ", "KK", "QG"],
  },
  {
    id: "sa20",
    code: "SA20",
    name: "SA20",
    region: "South Africa",
    format: "T20",
    accent: "#7C3AED",
    teams: ["MICT", "DSG", "JSK", "PC", "PR", "SEC"],
  },
  {
    id: "tnpl",
    code: "TNPL",
    name: "Tamil Nadu Premier League",
    region: "Tamil Nadu, India",
    format: "T20",
    accent: "#FBBF24",
    teams: ["LKK", "NRK", "DD", "SMP", "RTW", "ITT", "SS", "CSG"],
  },
  {
    id: "cpl",
    code: "CPL",
    name: "Caribbean Premier League",
    region: "West Indies",
    format: "T20",
    accent: "#22D3EE",
    teams: ["TKR", "GAW", "BR", "JT", "SKNP", "SLK"],
  },
];

export const DOMESTIC_TOURNAMENTS = [
  { id: "ranji", code: "RANJI", name: "Ranji Trophy", format: "First-Class", accent: "#FBBF24" },
  { id: "vijay_hazare", code: "VHT", name: "Vijay Hazare Trophy", format: "List A (50 ov)", accent: "#2563EB" },
  { id: "smat", code: "SMAT", name: "Syed Mushtaq Ali Trophy", format: "T20", accent: "#7C3AED" },
];

export const DOMESTIC_TEAMS = [
  { code: "TN", name: "Tamil Nadu", accent: "#FBBF24" },
  { code: "MUM", name: "Mumbai", accent: "#2563EB" },
  { code: "KAR", name: "Karnataka", accent: "#10B981" },
  { code: "DEL", name: "Delhi", accent: "#3B82F6" },
  { code: "KER", name: "Kerala", accent: "#059669" },
  { code: "GUJ", name: "Gujarat", accent: "#7C3AED" },
  { code: "PUN", name: "Punjab", accent: "#EF4444" },
  { code: "BEN", name: "Bengal", accent: "#22D3EE" },
];

export const WOMENS_COMPETITIONS = [
  { id: "w_intl", code: "W-INTL", name: "Women's International Cricket", format: "T20I / ODI / Test", accent: "#22D3EE" },
  { id: "wpl", code: "WPL", name: "Women's Premier League", format: "T20", accent: "#7C3AED" },
  { id: "wbbl", code: "WBBL", name: "Women's Big Bash League", format: "T20", accent: "#10B981" },
  { id: "w_wc", code: "W-WC", name: "Women's World Cup", format: "ODI / T20I", accent: "#FBBF24" },
];

export const U19_COMPETITIONS = [
  { id: "u19_wc", code: "U19-WC", name: "Under-19 World Cup", format: "Youth ODI", accent: "#2563EB" },
  { id: "u19_ac", code: "U19-AC", name: "Under-19 Asia Cup", format: "Youth ODI", accent: "#FBBF24" },
  { id: "u19_intl", code: "U19-INTL", name: "Under-19 International Matches", format: "Youth ODI / T20", accent: "#10B981" },
];

export const POPULAR_TOURNAMENTS = [
  { id: "intl_t20", category: "international", code: "T20I", name: "International T20 Series", subtitle: "IND vs AUS · Simulated Live", accent: "#2563EB", matchId: "demo" },
  { id: "ipl", category: "t20_leagues", code: "IPL", name: "Indian Premier League", subtitle: "10 franchises · Not scheduled", accent: "#2563EB", matchId: null },
  { id: "bbl", category: "t20_leagues", code: "BBL", name: "Big Bash League", subtitle: "8 clubs · Not scheduled", accent: "#10B981", matchId: null },
  { id: "tnpl", category: "t20_leagues", code: "TNPL", name: "Tamil Nadu Premier League", subtitle: "8 teams · Not scheduled", accent: "#FBBF24", matchId: null },
  { id: "ranji", category: "domestic", code: "RANJI", name: "Ranji Trophy", subtitle: "First-Class · Not scheduled", accent: "#FBBF24", matchId: null },
  { id: "wpl", category: "women", code: "WPL", name: "Women's Premier League", subtitle: "Women's T20 · Not scheduled", accent: "#7C3AED", matchId: null },
  { id: "w_wc", category: "women", code: "W-WC", name: "Women's World Cup", subtitle: "Global Championship", accent: "#22D3EE", matchId: null },
  { id: "u19_wc", category: "u19", code: "U19", name: "Under-19 World Cup", subtitle: "Youth Cricket", accent: "#10B981", matchId: null },
];

/**
 * Clearly labeled SIMULATED DEMO fixtures for local testing across ALL 5 categories.
 * - Start times are generated dynamically relative to `Date.now()` so countdowns tick live.
 * - Never presented as real-world schedules or real cricket scores.
 * - Only `demo` (IND vs AUS, T20I) is wired to the live backend WebSocket simulator.
 */
function futureIso(hoursAhead) {
  return new Date(Date.now() + hoursAhead * 3600 * 1000).toISOString();
}

export function buildSimulatedFixtures() {
  return [
    {
      id: "sim_intl_eng_sa",
      category: "international",
      tournament: "International T20 Series",
      format: "T20I",
      teamA: { code: "ENG", name: "England" },
      teamB: { code: "SA", name: "South Africa" },
      venue: "Lord's, London, UK",
      status: "upcoming",
      startsAt: futureIso(2.5),
      isSimulated: true,
      note: "Simulated test fixture — not a live backend stream.",
    },
    {
      id: "sim_ipl_csk_mi",
      category: "t20_leagues",
      tournament: "Indian Premier League",
      format: "T20",
      teamA: { code: "CSK", name: "Chennai Super Kings" },
      teamB: { code: "MI", name: "Mumbai Indians" },
      venue: "M. A. Chidambaram Stadium, Chennai, India",
      status: "upcoming",
      startsAt: futureIso(4),
      isSimulated: true,
      note: "Simulated T20 league fixture for testing.",
    },
    {
      id: "sim_tnpl_lkk_nrk",
      category: "t20_leagues",
      tournament: "Tamil Nadu Premier League",
      format: "T20",
      teamA: { code: "LKK", name: "Lyca Kovai Kings" },
      teamB: { code: "NRK", name: "Nellai Royal Kings" },
      venue: "NPR College Ground, Dindigul, India",
      status: "completed",
      resultText: "Simulated test result: LKK won by 14 runs (demo data)",
      standings: { winner: "LKK", loser: "NRK", marginNrr: 0.7 },
      startsAt: futureIso(-6),
      isSimulated: true,
    },
    {
      id: "sim_ranji_tn_mum",
      category: "domestic",
      tournament: "Ranji Trophy",
      format: "First-Class",
      teamA: { code: "TN", name: "Tamil Nadu" },
      teamB: { code: "MUM", name: "Mumbai" },
      venue: "M. A. Chidambaram Stadium, Chennai, India",
      status: "upcoming",
      startsAt: futureIso(24),
      isSimulated: true,
      note: "Simulated domestic fixture for testing.",
    },
    {
      id: "sim_smat_kar_del",
      category: "domestic",
      tournament: "Syed Mushtaq Ali Trophy",
      format: "T20",
      teamA: { code: "KAR", name: "Karnataka" },
      teamB: { code: "DEL", name: "Delhi" },
      venue: "M. Chinnaswamy Stadium, Bengaluru, India",
      status: "completed",
      resultText: "Simulated test result: KAR won by 5 wickets (demo data)",
      standings: { winner: "KAR", loser: "DEL", marginNrr: 0.45 },
      startsAt: futureIso(-12),
      isSimulated: true,
    },
    {
      id: "sim_wpl_rcb_mi",
      category: "women",
      tournament: "Women's Premier League",
      format: "T20",
      teamA: { code: "IND-W", name: "India Women" },
      teamB: { code: "AUS-W", name: "Australia Women" },
      venue: "DY Patil Stadium, Navi Mumbai, India",
      status: "upcoming",
      startsAt: futureIso(5.5),
      isSimulated: true,
      note: "Simulated Women's cricket fixture for testing.",
    },
    {
      id: "sim_wbbl_sco_six",
      category: "women",
      tournament: "Women's Big Bash League",
      format: "T20",
      teamA: { code: "ENG-W", name: "England Women" },
      teamB: { code: "SA-W", name: "South Africa Women" },
      venue: "Adelaide Oval, Adelaide, Australia",
      status: "completed",
      resultText: "Simulated test result: ENG-W won by 8 runs (demo data)",
      standings: { winner: "ENG-W", loser: "SA-W", marginNrr: 0.4 },
      startsAt: futureIso(-8),
      isSimulated: true,
    },
    {
      id: "sim_u19_ind_pak",
      category: "u19",
      tournament: "Under-19 Asia Cup",
      format: "Youth ODI",
      teamA: { code: "IND-U19", name: "India U19" },
      teamB: { code: "PAK-U19", name: "Pakistan U19" },
      venue: "Dubai International Stadium, Dubai, UAE",
      status: "upcoming",
      startsAt: futureIso(28),
      isSimulated: true,
      note: "Simulated Youth Cricket fixture for testing.",
    },
    {
      id: "sim_u19_aus_eng",
      category: "u19",
      tournament: "Under-19 World Cup",
      format: "Youth ODI",
      teamA: { code: "AUS-U19", name: "Australia U19" },
      teamB: { code: "ENG-U19", name: "England U19" },
      venue: "Willowmoore Park, Benoni, South Africa",
      status: "completed",
      resultText: "Simulated test result: AUS-U19 won by 3 wickets (demo data)",
      standings: { winner: "AUS-U19", loser: "ENG-U19", marginNrr: 0.28 },
      startsAt: futureIso(-20),
      isSimulated: true,
    },
  ];
}

export function computePointsTable(fixtures) {
  const byTeam = new Map();
  for (const fx of fixtures) {
    if (fx.status !== "completed" || !fx.standings) continue;
    const { winner, loser, marginNrr = 0 } = fx.standings;
    const ensure = (code, name) => {
      if (!byTeam.has(code)) {
        byTeam.set(code, { code, name, tournament: fx.tournament, played: 0, won: 0, lost: 0, nr: 0, pts: 0, nrr: 0 });
      }
      return byTeam.get(code);
    };
    const wTeam = fx.teamA.code === winner ? fx.teamA : fx.teamB;
    const lTeam = fx.teamA.code === loser ? fx.teamA : fx.teamB;
    const wRow = ensure(wTeam.code, wTeam.name);
    const lRow = ensure(lTeam.code, lTeam.name);
    wRow.played += 1;
    wRow.won += 1;
    wRow.pts += 2;
    wRow.nrr = Number((wRow.nrr + marginNrr).toFixed(2));
    lRow.played += 1;
    lRow.lost += 1;
    lRow.nrr = Number((lRow.nrr - marginNrr).toFixed(2));
  }
  return [...byTeam.values()].sort((a, b) => b.pts - a.pts || b.nrr - a.nrr);
}
