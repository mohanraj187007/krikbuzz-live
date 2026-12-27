/**
 * Original lightweight SVG national flags for international cricket teams.
 * Automatically maps demo IDs MUM -> IND and CHE -> AUS.
 */
export default function TeamBadge({ teamCode, size = 28 }) {
  const raw = String(teamCode || "").toUpperCase();
  const code = raw === "MUM" ? "IND" : raw === "CHE" ? "AUS" : raw;
  const h = Math.round(size * 0.68);

  if (code === "IND") {
    return (
      <svg width={size} height={h} viewBox="0 0 36 24" className="team-flag" aria-hidden="true">
        <rect width="36" height="8" fill="#FF9933" rx="2" />
        <rect y="8" width="36" height="8" fill="#FFFFFF" />
        <rect y="16" width="36" height="8" fill="#138808" rx="2" />
        <circle cx="18" cy="12" r="3" fill="none" stroke="#1E3A8A" strokeWidth="1" />
        <circle cx="18" cy="12" r="0.8" fill="#1E3A8A" />
      </svg>
    );
  }

  if (code === "AUS") {
    return (
      <svg width={size} height={h} viewBox="0 0 36 24" className="team-flag" aria-hidden="true">
        <rect width="36" height="24" fill="#0B2568" rx="2" />
        {/* Stylized Union canton */}
        <path d="M0 0h16v12H0z" fill="#00247D" />
        <path d="M0 0l16 12M16 0L0 12" stroke="#FFFFFF" strokeWidth="1.8" />
        <path d="M0 0l16 12M16 0L0 12" stroke="#CF142B" strokeWidth="0.8" />
        <path d="M8 0v12M0 6h16" stroke="#FFFFFF" strokeWidth="2.8" />
        <path d="M8 0v12M0 6h16" stroke="#CF142B" strokeWidth="1.4" />
        {/* Southern Cross stars */}
        <g fill="#FFFFFF">
          <circle cx="8" cy="18" r="1.8" />
          <circle cx="27" cy="6" r="1.2" />
          <circle cx="31" cy="11" r="1.2" />
          <circle cx="23" cy="12" r="1.2" />
          <circle cx="27" cy="18" r="1.4" />
        </g>
      </svg>
    );
  }

  if (code === "ENG") {
    return (
      <svg width={size} height={h} viewBox="0 0 36 24" className="team-flag" aria-hidden="true">
        <rect width="36" height="24" fill="#FFFFFF" rx="2" />
        <rect x="15" width="6" height="24" fill="#CE1124" />
        <rect y="9" width="36" height="6" fill="#CE1124" />
      </svg>
    );
  }

  if (code === "SA") {
    return (
      <svg width={size} height={h} viewBox="0 0 36 24" className="team-flag" aria-hidden="true">
        <rect width="36" height="12" fill="#E03C31" rx="2" />
        <rect y="12" width="36" height="12" fill="#001489" rx="2" />
        <path d="M0 0l14 12L0 24h5l12-10h19v-4H17L5 0z" fill="#FFFFFF" />
        <path d="M0 2l12 10L0 22h3l11-9h22v-2H14L3 2z" fill="#007749" />
        <polygon points="0,4 9,12 0,20" fill="#FFB81C" />
        <polygon points="0,6 7,12 0,18" fill="#000000" />
      </svg>
    );
  }

  if (code === "NZ") {
    return (
      <svg width={size} height={h} viewBox="0 0 36 24" className="team-flag" aria-hidden="true">
        <rect width="36" height="24" fill="#00247D" rx="2" />
        <path d="M0 0h16v12H0z" fill="#00247D" />
        <path d="M8 0v12M0 6h16" stroke="#FFFFFF" strokeWidth="2.6" />
        <path d="M8 0v12M0 6h16" stroke="#CC142B" strokeWidth="1.2" />
        <g fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.6">
          <circle cx="27" cy="6" r="1.4" />
          <circle cx="31" cy="11" r="1.4" />
          <circle cx="23" cy="12" r="1.4" />
          <circle cx="27" cy="18" r="1.6" />
        </g>
      </svg>
    );
  }

  if (code === "PAK") {
    return (
      <svg width={size} height={h} viewBox="0 0 36 24" className="team-flag" aria-hidden="true">
        <rect width="36" height="24" fill="#01411C" rx="2" />
        <rect width="9" height="24" fill="#FFFFFF" rx="2" />
        <circle cx="22" cy="12" r="5.5" fill="#FFFFFF" />
        <circle cx="23.8" cy="10.8" r="4.8" fill="#01411C" />
        <circle cx="25.5" cy="9.2" r="1.3" fill="#FFFFFF" />
      </svg>
    );
  }

  if (code === "SL") {
    return (
      <svg width={size} height={h} viewBox="0 0 36 24" className="team-flag" aria-hidden="true">
        <rect width="36" height="24" fill="#FFBE29" rx="2" />
        <rect x="2" y="2" width="6" height="20" fill="#00534E" />
        <rect x="8" y="2" width="6" height="20" fill="#EB7400" />
        <rect x="16" y="2" width="18" height="20" fill="#8D153A" rx="1" />
        <circle cx="25" cy="12" r="4" fill="#FFBE29" opacity="0.85" />
      </svg>
    );
  }

  if (code === "AFG") {
    return (
      <svg width={size} height={h} viewBox="0 0 36 24" className="team-flag" aria-hidden="true">
        <rect width="12" height="24" fill="#111827" rx="2" />
        <rect x="12" width="12" height="24" fill="#D32011" />
        <rect x="24" width="12" height="24" fill="#007A36" rx="2" />
        <circle cx="18" cy="12" r="3.4" fill="none" stroke="#FFFFFF" strokeWidth="1" />
      </svg>
    );
  }

  if (code === "BAN") {
    return (
      <svg width={size} height={h} viewBox="0 0 36 24" className="team-flag" aria-hidden="true">
        <rect width="36" height="24" fill="#006A4E" rx="2" />
        <circle cx="16" cy="12" r="6" fill="#F42A41" />
      </svg>
    );
  }

  if (code === "WI") {
    return (
      <svg width={size} height={h} viewBox="0 0 36 24" className="team-flag" aria-hidden="true">
        <rect width="36" height="24" fill="#7B0041" rx="2" />
        <rect x="2" y="2" width="32" height="20" fill="none" stroke="#FBBF24" strokeWidth="1.2" rx="1" />
        <path d="M18 16V9M18 11l-4-2M18 11l4-2M18 9l-2-3M18 9l2-3" stroke="#FBBF24" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <span className="team-badge-fallback" style={{ width: size, height: h }} aria-hidden="true">
      {code.slice(0, 3) || "TBC"}
    </span>
  );
}
