function SvgIcon({ children, size = 18, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`ui-icon ${className}`}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function MatchIcon({ size = 18, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M7.5 6.8c2.6 3.1 2.6 7.3 0 10.4" strokeDasharray="2 2" />
      <path d="M16.5 6.8c-2.6 3.1-2.6 7.3 0 10.4" strokeDasharray="2 2" />
    </SvgIcon>
  );
}

export function TargetIcon({ size = 18, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </SvgIcon>
  );
}

export function TrophyIcon({ size = 18, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M6 4h12v5a6 6 0 0 1-12 0V4Z" />
      <path d="M6 6H3v2a3 3 0 0 0 3 3" />
      <path d="M18 6h3v2a3 3 0 0 1-3 3" />
      <path d="M12 15v4" />
      <path d="M8 20h8" />
    </SvgIcon>
  );
}

export function ChatIcon({ size = 18, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M21 14a3 3 0 0 1-3 3H8l-5 4V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8Z" />
    </SvgIcon>
  );
}

export function SparkleIcon({ size = 18, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7L12 3Z" />
      <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />
    </SvgIcon>
  );
}

export function SunIcon({ size = 16, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </SvgIcon>
  );
}

export function MoonIcon({ size = 16, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </SvgIcon>
  );
}

export function MailIcon({ size = 17, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </SvgIcon>
  );
}

export function LockIcon({ size = 17, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </SvgIcon>
  );
}

export function EyeIcon({ size = 17, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
      <circle cx="12" cy="12" r="2.8" />
    </SvgIcon>
  );
}

export function EyeOffIcon({ size = 17, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6a2.8 2.8 0 0 0 3.8 3.8" />
      <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a16.8 16.8 0 0 1-3.2 4.1" />
      <path d="M6.6 6.7A16.5 16.5 0 0 0 2 12s3.5 7 10 7a10.2 10.2 0 0 0 4-.8" />
    </SvgIcon>
  );
}

export function BroadcastIcon({ size = 24, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
      <path d="M8.5 15.5a5 5 0 0 1 0-7" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M5.6 18.4a9 9 0 0 1 0-12.8" />
      <path d="M18.4 5.6a9 9 0 0 1 0 12.8" />
    </SvgIcon>
  );
}

export function AnalyticsIcon({ size = 24, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M4 20V10" />
      <path d="M10 20V4" />
      <path d="M16 20v-7" />
      <path d="M22 20H2" />
    </SvgIcon>
  );
}

export function DocumentIcon({ size = 24, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" />
      <path d="M14 3v6h6" />
      <path d="M8 13h8" />
      <path d="M8 17h5" />
    </SvgIcon>
  );
}

export function ShieldCheckIcon({ size = 15, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </SvgIcon>
  );
}

export function UsersGroupIcon({ size = 34, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </SvgIcon>
  );
}

export function DatabaseIcon({ size = 20, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
      <path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
    </SvgIcon>
  );
}

export function SignInArrowIcon({ size = 19, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <path d="m10 17 5-5-5-5" />
      <path d="M15 12H3" />
    </SvgIcon>
  );
}

export function BellIcon({ size = 17, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </SvgIcon>
  );
}

export function MicIcon({ size = 17, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0" />
      <line x1="12" y1="17" x2="12" y2="22" />
      <line x1="8" y1="22" x2="16" y2="22" />
    </SvgIcon>
  );
}

export function VolumeIcon({ size = 16, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M19 5a10 10 0 0 1 0 14" />
    </SvgIcon>
  );
}

export function GlobeIcon({ size = 17, className = "" }) {
  return (
    <SvgIcon size={size} className={className}>
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z" />
    </SvgIcon>
  );
}

const AVATAR_TONES = ["tone-1", "tone-2", "tone-3", "tone-4", "tone-5"];

export function getInitials(name) {
  const parts = String(name || "")
    .replace(/\./g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getAvatarTone(seed) {
  const str = String(seed || "");
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export function MenuIcon({ size = 20, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

export function CloseIcon({ size = 20, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
