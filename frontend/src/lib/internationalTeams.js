/**
 * Non-destructive international display mapping for the continuous simulated `demo` match.
 * Preserves backend match ID `demo`, DB records, sequence continuity, and all existing tests.
 */
export const SIMULATED_VENUE = "Wankhede Stadium, Mumbai";
export const SIMULATED_FORMAT = "International T20";

export function mapTeamDisplay(shortOrId, fallbackName = "") {
  const key = String(shortOrId || "").toUpperCase();
  if (key === "MUM" || key === "TEAM_MUM" || key === "IND") {
    return { code: "IND", name: "India", color: "#2563EB" };
  }
  if (key === "CHE" || key === "TEAM_CHE" || key === "AUS") {
    return { code: "AUS", name: "Australia", color: "#FBBF24" };
  }
  return { code: key || "TBC", name: fallbackName || key || "Team", color: "#64748B" };
}

export const PLAYER_NAME_BY_ID = {
  // India (IND) — mapped 1:1 from team_mum
  mum_p1: "R. Sharma",
  mum_p2: "I. Kishan",
  mum_p3: "S. Yadav",
  mum_p4: "T. Varma",
  mum_p5: "H. Pandya",
  mum_p6: "R. Singh",
  mum_p7: "A. Patel",
  mum_p8: "A. Singh",
  mum_p9: "K. Yadav",
  mum_p10: "J. Bumrah",
  mum_p11: "M. Siraj",

  // Australia (AUS) — mapped 1:1 from team_che
  che_p1: "T. Head",
  che_p2: "M. Marsh",
  che_p3: "S. Smith",
  che_p4: "G. Maxwell",
  che_p5: "M. Stoinis",
  che_p6: "J. Inglis",
  che_p7: "C. Green",
  che_p8: "M. Starc",
  che_p9: "A. Zampa",
  che_p10: "P. Cummins",
  che_p11: "T. David",
};

const DISPLAY_TOKEN_MAP = {
  "Mumbai Mavericks": "India",
  "Chennai Chargers": "Australia",
  MUM: "IND",
  CHE: "AUS",
  "T. David": "R. Singh",
  "N. Dhir": "A. Patel",
  "G. Coetzee": "A. Singh",
  "P. Chawla": "K. Yadav",
  "T. Boult": "M. Siraj",
  "R. Gaikwad": "T. Head",
  "D. Conway": "M. Marsh",
  "A. Rahane": "S. Smith",
  "S. Dube": "G. Maxwell",
  "R. Jadeja": "M. Stoinis",
  "M. Dhoni": "J. Inglis",
  "S. Curran": "C. Green",
  "D. Chahar": "M. Starc",
  "M. Theekshana": "A. Zampa",
  "M. Pathirana": "P. Cummins",
  "T. Deshpande": "T. David",
};

// Single-pass regex so replacements never chain (e.g. T. Deshpande -> T. David stays T. David).
const DISPLAY_TOKEN_REGEX = new RegExp(
  Object.keys(DISPLAY_TOKEN_MAP)
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|"),
  "g"
);

export function mapPlayerName(playerId, fallbackName = "") {
  if (playerId && PLAYER_NAME_BY_ID[playerId]) {
    return PLAYER_NAME_BY_ID[playerId];
  }
  if (fallbackName && DISPLAY_TOKEN_MAP[fallbackName]) {
    return DISPLAY_TOKEN_MAP[fallbackName];
  }
  return fallbackName || "";
}

export function mapDeliveryDisplayText(text) {
  if (!text) return "";
  return String(text).replace(DISPLAY_TOKEN_REGEX, (match) => DISPLAY_TOKEN_MAP[match] || match);
}

export const INTERNATIONAL_TEAMS = [
  { code: "IND", name: "India", region: "Asia", accent: "#2563EB", status: "Simulated fixture live" },
  { code: "AUS", name: "Australia", region: "Oceania", accent: "#FBBF24", status: "Simulated fixture live" },
  { code: "ENG", name: "England", region: "Europe", accent: "#EF4444", status: "No active fixture" },
  { code: "SA", name: "South Africa", region: "Africa", accent: "#10B981", status: "No active fixture" },
  { code: "NZ", name: "New Zealand", region: "Oceania", accent: "#64748B", status: "No active fixture" },
  { code: "PAK", name: "Pakistan", region: "Asia", accent: "#059669", status: "No active fixture" },
  { code: "SL", name: "Sri Lanka", region: "Asia", accent: "#1D4ED8", status: "No active fixture" },
  { code: "AFG", name: "Afghanistan", region: "Asia", accent: "#3B82F6", status: "No active fixture" },
];
