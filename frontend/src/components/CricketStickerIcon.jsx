/**
 * Original glossy 3D graphical SVG icons for:
 * 1) Mobile Floating Glass Bottom Navigation (5 unique colorful sports emblems).
 * 2) Custom Cricket Gaming Stickers & Emotes (transparent backgrounds, realistic
 *    cricket equipment, batsman silhouettes, stitched red balls, broken stumps, trophies).
 */

export function GamingNavIcon({ type, size = 24 }) {
  if (type === "home") {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id="gn-stad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
        </defs>
        <ellipse cx="16" cy="21" rx="13" ry="6.5" fill="url(#gn-stad)" stroke="#bfdbfe" strokeWidth="1.2" />
        <ellipse cx="16" cy="21" rx="9" ry="3.8" fill="#0f766e" />
        <path d="M5 17c0-4 5-7 11-7s11 3 11 7" fill="none" stroke="#93c5fd" strokeWidth="2" />
        <rect x="6" y="7" width="2" height="9" rx="1" fill="#fde047" />
        <rect x="24" y="7" width="2" height="9" rx="1" fill="#fde047" />
        <circle cx="7" cy="6.5" r="2" fill="#fef9c3" />
        <circle cx="25" cy="6.5" r="2" fill="#fef9c3" />
      </svg>
    );
  }

  if (type === "live") {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <radialGradient id="gn-ball" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#f87171" />
            <stop offset="55%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </radialGradient>
        </defs>
        <circle cx="16" cy="16" r="11.5" fill="url(#gn-ball)" stroke="#fecaca" strokeWidth="1" />
        <path d="M9 8.5c4.5 5 9.5 10 14 15" fill="none" stroke="#fef2f2" strokeWidth="1.5" strokeDasharray="2.2 1.8" />
        <path d="M7.5 11c4.5 5 9.5 10 14 15" fill="none" stroke="#fde68a" strokeWidth="1" strokeDasharray="2 2" opacity="0.85" />
      </svg>
    );
  }

  if (type === "chat") {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
        <defs>
          <linearGradient id="gn-chat" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="55%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
        </defs>
        <path
          d="M6 12a5 5 0 0 1 5-5h14a5 5 0 0 1 5 5v9a5 5 0 0 1-5 5H17l-6 4.5V26a5 5 0 0 1-5-5v-9z"
          fill="url(#gn-chat)"
          stroke="#fef9c3"
          strokeWidth="1.2"
        />
        <circle cx="13" cy="16.5" r="2" fill="#451a03" />
        <circle cx="18" cy="16.5" r="2" fill="#451a03" />
        <circle cx="23" cy="16.5" r="2" fill="#451a03" />
      </svg>
    );
  }

  if (type === "news") {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id="gn-news" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#047857" />
          </linearGradient>
        </defs>
        <rect x="5" y="6" width="20" height="20" rx="3" fill="url(#gn-news)" stroke="#a7f3d0" strokeWidth="1.2" />
        <rect x="23" y="10" width="4" height="16" rx="1.5" fill="#065f46" />
        <rect x="8" y="9" width="14" height="4" rx="1" fill="#ecfdf5" />
        <rect x="8" y="15" width="7" height="7" rx="1" fill="#6ee7b7" />
        <rect x="17" y="15" width="5" height="2" rx="0.8" fill="#d1fae5" />
        <rect x="17" y="19" width="5" height="2" rx="0.8" fill="#d1fae5" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="gn-trophy" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="60%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <path d="M9 6h14v7a7 7 0 0 1-14 0V6z" fill="url(#gn-trophy)" stroke="#fef08a" strokeWidth="1.1" />
      <path d="M9 8H6a3 3 0 0 0 3 5M23 8h3a3 3 0 0 1-3 5" fill="none" stroke="#c084fc" strokeWidth="2" />
      <rect x="14.5" y="19" width="3" height="5" fill="#fbbf24" />
      <rect x="10" y="24" width="12" height="3.5" rx="1.2" fill="#7c3aed" stroke="#fde047" strokeWidth="0.9" />
    </svg>
  );
}

/**
 * Compact 3D transparent-background SVG artwork for cricket stickers & gaming emotes.
 */
export function CricketStickerArt({ sticker, size = 38 }) {
  if (!sticker) return null;
  const gid = `sg-${sticker.id}-${size}`;
  const art = sticker.art || "emote";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className="cricket-sticker-svg"
      role="img"
      aria-label={sticker.label}
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={sticker.primary} />
          <stop offset="100%" stopColor={sticker.secondary} />
        </linearGradient>
        <radialGradient id={`${gid}-shine`} cx="32%" cy="22%" r="60%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {art === "batter" && (
        <>
          <circle cx="24" cy="24" r="21" fill={`url(#${gid})`} stroke={sticker.accent} strokeWidth="2.2" />
          <circle cx="24" cy="24" r="20" fill={`url(#${gid}-shine)`} />
          {/* Stylized batsman swing silhouette */}
          <path d="M11 33L27 11" stroke="#fde68a" strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="15" cy="14" r="3.4" fill="#0f172a" opacity="0.65" />
          <path d="M11 22l6-4 5 7-5 10" stroke="#0f172a" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.5" />
          <text
            x="30"
            y="36"
            textAnchor="middle"
            fill="#ffffff"
            stroke="#0f172a"
            strokeWidth="1.4"
            paintOrder="stroke"
            fontSize="24"
            fontWeight="900"
            fontFamily="Inter, system-ui, sans-serif"
          >
            {sticker.badge}
          </text>
        </>
      )}

      {art === "run" && (
        <>
          <circle cx="24" cy="24" r="21" fill={`url(#${gid})`} stroke={sticker.accent} strokeWidth="2.2" />
          <circle cx="24" cy="24" r="20" fill={`url(#${gid}-shine)`} />
          <path d="M10 35L23 12" stroke="#fde68a" strokeWidth="3.8" strokeLinecap="round" opacity="0.9" />
          <text
            x="27"
            y="34"
            textAnchor="middle"
            fill="#ffffff"
            stroke="#0f172a"
            strokeWidth="1.2"
            paintOrder="stroke"
            fontSize="23"
            fontWeight="900"
            fontFamily="Inter, system-ui, sans-serif"
          >
            {sticker.badge}
          </text>
        </>
      )}

      {art === "stumps" && (
        <>
          <polygon points="24,2 44,12 40,38 24,46 8,38 4,12" fill={`url(#${gid})`} stroke={sticker.accent} strokeWidth="2" />
          <rect x="13" y="14" width="4" height="24" rx="1.5" fill="#fde68a" transform="rotate(-12 15 26)" />
          <rect x="22" y="12" width="4" height="26" rx="1.5" fill="#fef3c7" />
          <rect x="31" y="15" width="4" height="23" rx="1.5" fill="#fde68a" transform="rotate(14 33 26)" />
          <rect x="12" y="8" width="9" height="3" rx="1.5" fill="#ef4444" stroke="#fef08a" strokeWidth="0.9" transform="rotate(-24 16 9)" />
          <rect x="27" y="9" width="9" height="3" rx="1.5" fill="#ef4444" stroke="#fef08a" strokeWidth="0.9" transform="rotate(26 31 10)" />
          <text x="24" y="42" textAnchor="middle" fill="#ffffff" stroke="#7f1d1d" strokeWidth="1.4" paintOrder="stroke" fontSize="10.5" fontWeight="900">
            {sticker.badge}
          </text>
        </>
      )}

      {art === "ball" && (
        <>
          <circle cx="24" cy="24" r="20" fill={`url(#${gid})`} stroke={sticker.accent} strokeWidth="2" />
          <circle cx="24" cy="24" r="19" fill={`url(#${gid}-shine)`} />
          <path d="M12 12c7 7 17 17 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeDasharray="3 2.4" opacity="0.9" />
          <text x="24" y="30" textAnchor="middle" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" paintOrder="stroke" fontSize={sticker.badge.length >= 3 ? "11" : "17"} fontWeight="900">
            {sticker.badge}
          </text>
        </>
      )}

      {art === "speed" && (
        <>
          <polygon points="24,2 45,14 45,34 24,46 3,34 3,14" fill={`url(#${gid})`} stroke={sticker.accent} strokeWidth="2" />
          <path d="M27 7L13 26h10l-3 15 15-20H25l2-14z" fill="#fef08a" stroke="#b45309" strokeWidth="1.2" />
          <text x="24" y="43" textAnchor="middle" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" paintOrder="stroke" fontSize="9.5" fontWeight="900">
            {sticker.badge}
          </text>
        </>
      )}

      {art === "flame" && (
        <>
          <path d="M24 3c3 9 14 14 14 25a14 14 0 0 1-28 0c0-8 6-12 7-18 2 4 4 5 5 5 1-4 1-8 2-12z" fill={`url(#${gid})`} stroke={sticker.accent} strokeWidth="1.8" />
          <path d="M24 19c2 5 7 7 7 13a7 7 0 0 1-14 0c0-4 4-7 7-13z" fill="#fef08a" />
        </>
      )}

      {art === "trophy" && (
        <>
          <circle cx="24" cy="24" r="21" fill="rgba(15, 23, 42, 0.35)" stroke={sticker.accent} strokeWidth="1.8" />
          <path d="M13 10h22v10a11 11 0 0 1-22 0V10z" fill={`url(#${gid})`} stroke="#fef9c3" strokeWidth="1.6" />
          <path d="M13 13H8a4 4 0 0 0 5 7M35 13h5a4 4 0 0 1-5 7" fill="none" stroke="#fde047" strokeWidth="2.8" />
          <rect x="21" y="30" width="6" height="6" fill="#fbbf24" />
          <rect x="15" y="36" width="18" height="5" rx="2" fill="#92400e" stroke="#fef08a" strokeWidth="1.2" />
        </>
      )}

      {(art === "starburst" || art === "emote") && (
        <>
          <path
            d="M24 2l5.8 7.5 9.4-1.8 1.4 9.5 8.2 4.8-4.8 8.2 2.4 9.2-9.2 2.4L33 46l-9-3.8L15 46l-4.2-6.2-9.2-2.4 2.4-9.2-4.8-8.2 8.2-4.8 1.4-9.5 9.4 1.8z"
            fill={`url(#${gid})`}
            stroke={sticker.accent}
            strokeWidth="1.6"
            transform="scale(0.88) translate(3.2, 3.2)"
          />
          <circle cx="24" cy="24" r="15" fill={`url(#${gid}-shine)`} />
          <text
            x="24"
            y="29"
            textAnchor="middle"
            fill="#ffffff"
            stroke="#0f172a"
            strokeWidth="1.5"
            paintOrder="stroke"
            fontSize={sticker.badge.length >= 4 ? "10.5" : sticker.badge.length === 3 ? "13" : "16"}
            fontWeight="900"
            fontFamily="Inter, system-ui, sans-serif"
          >
            {sticker.badge}
          </text>
        </>
      )}
    </svg>
  );
}

/** Compatibility alias if anything imports CricketStickerBadge */
export function CricketStickerBadge({ sticker, compact = false }) {
  return <CricketStickerArt sticker={sticker} size={compact ? 30 : 42} />;
}
