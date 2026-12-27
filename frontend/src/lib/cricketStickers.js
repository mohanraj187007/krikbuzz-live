/**
 * Predefined Krikbuzz Live Graphical Collections:
 * - Collection A: Glossy 3D Emojis (insert into text messages)
 * - Collection B: Custom Cricket Gaming Stickers (send via `[[sticker:<id>]]`)
 * - Collection C: Gaming Emotes (send via `[[sticker:<id>]]`)
 * Strict allowlist matches backend `ALLOWED_STICKER_IDS` in `backend/src/chat/chatService.js`.
 */

export const CRICKET_STICKERS = [
  // Batting
  { id: "single", label: "Single 1", badge: "1", category: "batting", primary: "#10b981", secondary: "#047857", accent: "#a7f3d0", art: "run" },
  { id: "double", label: "Double 2", badge: "2", category: "batting", primary: "#06b6d4", secondary: "#0e7490", accent: "#a5f3fc", art: "run" },
  { id: "triple", label: "Triple 3", badge: "3", category: "batting", primary: "#3b82f6", secondary: "#1d4ed8", accent: "#bfdbfe", art: "run" },
  { id: "four", label: "Four!", badge: "4", category: "batting", primary: "#2563eb", secondary: "#1e3a8a", accent: "#60a5fa", art: "batter" },
  { id: "six", label: "Six!", badge: "6", category: "batting", primary: "#ef4444", secondary: "#991b1b", accent: "#fde047", art: "batter" },
  { id: "dot", label: "Dot Ball", badge: "•", category: "batting", primary: "#64748b", secondary: "#334155", accent: "#cbd5e1", art: "ball" },

  // Bowling
  { id: "fast_ball", label: "Fast Ball", badge: "FAST", category: "bowling", primary: "#f59e0b", secondary: "#b45309", accent: "#fde68a", art: "speed" },
  { id: "spin_ball", label: "Spin Ball", badge: "SPIN", category: "bowling", primary: "#8b5cf6", secondary: "#5b21b6", accent: "#ddd6fe", art: "ball" },
  { id: "yorker", label: "Yorker", badge: "YORK", category: "bowling", primary: "#ec4899", secondary: "#9d174d", accent: "#fbcfe8", art: "speed" },
  { id: "wide", label: "Wide Ball", badge: "WD", category: "bowling", primary: "#eab308", secondary: "#854d0e", accent: "#fef08a", art: "ball" },
  { id: "no_ball", label: "No Ball", badge: "NB", category: "bowling", primary: "#f97316", secondary: "#9a3412", accent: "#fed7aa", art: "ball" },

  // Wickets
  { id: "out", label: "OUT!", badge: "OUT", category: "wickets", primary: "#dc2626", secondary: "#7f1d1d", accent: "#fde047", art: "stumps" },
  { id: "stumps", label: "Bowled", badge: "WKT", category: "wickets", primary: "#ef4444", secondary: "#7f1d1d", accent: "#fbbf24", art: "stumps" },
  { id: "catch", label: "Catch", badge: "C", category: "wickets", primary: "#0ea5e9", secondary: "#0369a1", accent: "#bae6fd", art: "ball" },
  { id: "drop", label: "Catch Drop", badge: "×", category: "wickets", primary: "#f43f5e", secondary: "#881337", accent: "#fecdd3", art: "ball" },
  { id: "run_out", label: "Run Out", badge: "RO", category: "wickets", primary: "#dc2626", secondary: "#991b1b", accent: "#fde047", art: "stumps" },

  // Achievements
  { id: "runs_25", label: "25 Runs", badge: "25", category: "achievements", primary: "#14b8a6", secondary: "#0f766e", accent: "#99f6e4", art: "starburst" },
  { id: "fifty", label: "Half Century", badge: "50", category: "achievements", primary: "#2563eb", secondary: "#1e3a8a", accent: "#fbbf24", art: "starburst" },
  { id: "century", label: "Century 100", badge: "100", category: "achievements", primary: "#fbbf24", secondary: "#b45309", accent: "#fef9c3", art: "starburst" },
  { id: "hattrick", label: "Hat-trick", badge: "3W", category: "achievements", primary: "#a855f7", secondary: "#6b21a8", accent: "#fde047", art: "stumps" },
  { id: "partnership", label: "Partnership", badge: "P", category: "achievements", primary: "#10b981", secondary: "#065f46", accent: "#6ee7b7", art: "run" },
  { id: "powerplay", label: "Powerplay", badge: "PP", category: "achievements", primary: "#2563eb", secondary: "#7c3aed", accent: "#22d3ee", art: "speed" },

  // Celebration
  { id: "trophy", label: "Trophy", badge: "CUP", category: "celebration", primary: "#fbbf24", secondary: "#92400e", accent: "#fef08a", art: "trophy" },
  { id: "victory", label: "Victory", badge: "WIN", category: "celebration", primary: "#10b981", secondary: "#047857", accent: "#fbbf24", art: "trophy" },
  { id: "energy", label: "Energy", badge: "⚡", category: "celebration", primary: "#22d3ee", secondary: "#0284c7", accent: "#f0f9ff", art: "speed" },
  { id: "fire", label: "Fire", badge: "HOT", category: "celebration", primary: "#f97316", secondary: "#b91c1c", accent: "#fde047", art: "flame" },
  { id: "star", label: "Golden Star", badge: "★", category: "celebration", primary: "#f59e0b", secondary: "#b45309", accent: "#fef3c7", art: "starburst" },
  { id: "cheers", label: "Team Cheers", badge: "GG", category: "celebration", primary: "#7c3aed", secondary: "#4c1d95", accent: "#e9d5ff", art: "trophy" },
];

export const GAMING_EMOTES = [
  { id: "gg", label: "GG", badge: "GG", primary: "#10b981", secondary: "#065f46", accent: "#a7f3d0", art: "emote" },
  { id: "hype", label: "HYPE", badge: "HYPE", primary: "#f59e0b", secondary: "#b45309", accent: "#fef08a", art: "emote" },
  { id: "wow", label: "WOW", badge: "WOW", primary: "#22d3ee", secondary: "#0369a1", accent: "#e0f2fe", art: "emote" },
  { id: "fire", label: "FIRE", badge: "FIRE", primary: "#f97316", secondary: "#991b1b", accent: "#fde047", art: "flame" },
  { id: "rage", label: "RAGE", badge: "RAGE", primary: "#ef4444", secondary: "#7f1d1d", accent: "#fca5a5", art: "emote" },
  { id: "victory", label: "WIN", badge: "WIN", primary: "#2563eb", secondary: "#1e3a8a", accent: "#fde047", art: "emote" },
  { id: "mvp", label: "MVP", badge: "MVP", primary: "#a855f7", secondary: "#581c87", accent: "#fde047", art: "starburst" },
  { id: "lets_go", label: "LET'S GO", badge: "GO!", primary: "#06b6d4", secondary: "#1d4ed8", accent: "#fef08a", art: "speed" },
  { id: "celebrate", label: "CELEBRATE", badge: "🎉", primary: "#ec4899", secondary: "#7c3aed", accent: "#fde047", art: "trophy" },
  { id: "trophy", label: "CHAMP", badge: "CUP", primary: "#fbbf24", secondary: "#92400e", accent: "#fef9c3", art: "trophy" },
];

export const STICKER_BY_ID = Object.fromEntries(
  [...CRICKET_STICKERS, ...GAMING_EMOTES].map((s) => [s.id, s])
);

export const QUICK_REACTIONS = [
  { id: "six", label: "Six!" },
  { id: "four", label: "Four!" },
  { id: "single", label: "Single 1" },
  { id: "out", label: "OUT!" },
  { id: "fire", label: "Fire" },
  { id: "trophy", label: "Trophy" },
];

const STICKER_TOKEN_RE = /^\[\[sticker:([a-z0-9_]{1,24})\]\]$/;

export function encodeStickerToken(stickerId) {
  return `[[sticker:${stickerId}]]`;
}

export function parseStickerToken(text) {
  if (typeof text !== "string") return null;
  const match = text.trim().match(STICKER_TOKEN_RE);
  if (!match) return null;
  return STICKER_BY_ID[match[1]] || null;
}

export const GLOSSY_EMOJIS = [
  { char: "😂", name: "laughing funny lol" },
  { char: "😭", name: "crying sad tears" },
  { char: "😡", name: "angry rage mad" },
  { char: "😱", name: "shocked omg wow" },
  { char: "😍", name: "love heart eyes" },
  { char: "👏", name: "clapping applause" },
  { char: "🎉", name: "celebration party" },
  { char: "❤️", name: "heart love red" },
  { char: "🔥", name: "fire hot lit" },
  { char: "😎", name: "cool shades" },
  { char: "🤔", name: "thinking hmm" },
  { char: "🤩", name: "excited star eyes" },
  { char: "😀", name: "smile happy" },
  { char: "💪", name: "strong power" },
  { char: "🏏", name: "cricket bat ball" },
  { char: "🏆", name: "trophy cup" },
  { char: "🙌", name: "hands celebrate" },
  { char: "💯", name: "hundred perfect" },
  { char: "🇮🇳", name: "india ind flag" },
  { char: "🇦🇺", name: "australia aus flag" },
];
