// SPDX-License-Identifier: AGPL-3.0-only
// Server-rendered original multi-color brand marks for sources, browsers, OSes,
// devices, and countries. All SVGs are bundled offline so no referrer host or
// browser detail ever leaves the local dashboard via a third-party favicon API.
import * as Flags from "country-flag-icons/react/3x2";
import { Globe, Link2, Monitor, Smartphone, Tablet } from "lucide-react";
import { useId } from "react";
import {
  siAndroid,
  siApple,
  siBluesky,
  siBrave,
  siClaude,
  siDevdotto,
  siEcosia,
  siGithub,
  siHashnode,
  siKagi,
  siLinux,
  siLobsters,
  siMedium,
  siNpm,
  siOpera,
  siPerplexity,
  siProducthunt,
  siSubstack,
  siVivaldi,
  siX,
  type SimpleIcon,
} from "simple-icons";
import { DIRECT_SOURCE } from "@/lib/sources";

const SIZE = 16;

function luminance(hex: string): number {
  const n = Number.parseInt(hex, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function SimpleBrand({ icon, title }: { icon: SimpleIcon; title?: string }) {
  // Near-black marks (GitHub, X, Apple, Medium, DEV) adapt to Paper & Night ink.
  const fill = luminance(icon.hex) < 0.04 ? "currentColor" : `#${icon.hex}`;
  return (
    <svg
      className="okur-icon"
      viewBox="0 0 24 24"
      width={SIZE}
      height={SIZE}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title && <title>{title}</title>}
      <path d={icon.path} fill={fill} />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Original multi-color brand SVGs (authentic paths & official brand colors)  */

function GoogleMark() {
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function LinkedInMark() {
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <rect width="24" height="24" rx="4" fill="#0A66C2" />
      <path
        fill="#FFFFFF"
        d="M7.15 9.45H4.28v9.23h2.87V9.45zM5.72 4.86a1.66 1.66 0 1 0 0 3.32 1.66 1.66 0 0 0 0-3.32zm13.99 8.55c0-2.96-1.58-4.34-3.69-4.34-1.7 0-2.46.94-2.89 1.6v-1.22h-2.87c.04.81 0 9.23 0 9.23h2.87v-5.15c0-.28.02-.55.1-.75.22-.55.73-1.12 1.58-1.12 1.11 0 1.56.85 1.56 2.09v4.93h2.87l.47-5.27z"
      />
    </svg>
  );
}

function HackerNewsMark() {
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <rect width="24" height="24" rx="4" fill="#FF6600" />
      <path
        fill="#FFFFFF"
        d="M11.1 13.78L6.5 5.4h2.36l3.18 6.18L15.16 5.4h2.32l-4.6 8.38V18.8h-1.78v-5.02z"
      />
    </svg>
  );
}

function YouTubeMark() {
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <path
        fill="#FF0000"
        d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81z"
      />
      <polygon fill="#FFFFFF" points="9.6,15.57 15.82,12 9.6,8.43" />
    </svg>
  );
}

function RedditMark() {
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#FF4500" />
      <path
        fill="#FFFFFF"
        d="M19.2 12c0-.88-.72-1.6-1.6-1.6-.43 0-.82.17-1.11.45-1.09-.78-2.59-1.29-4.26-1.35l.73-3.42 2.38.51a1.14 1.14 0 1 0 .14-.69l-2.66-.57a.36.36 0 0 0-.42.27l-.81 3.82c-1.7.05-3.22.56-4.33 1.35a1.6 1.6 0 1 0-1.79 2.61 3.2 3.2 0 0 0-.05.52c0 2.65 3.09 4.8 6.89 4.8 3.8 0 6.89-2.15 6.89-4.8 0-.18-.02-.35-.05-.52.62-.26 1.05-.87 1.05-1.58z"
      />
      <circle cx="9.6" cy="13.2" r="1.15" fill="#FF4500" />
      <circle cx="14.4" cy="13.2" r="1.15" fill="#FF4500" />
      <path
        fill="none"
        stroke="#FF4500"
        strokeWidth="1.05"
        strokeLinecap="round"
        d="M9.4 16.2c.78.78 2.02.98 2.6.98s1.82-.2 2.6-.98"
      />
    </svg>
  );
}

function FacebookMark() {
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#0866FF" />
      <path
        fill="#FFFFFF"
        d="M15.67 12.84l.51-3.32h-3.18V7.37c0-.91.44-1.79 1.87-1.79h1.45V2.76s-1.31-.22-2.57-.22c-2.62 0-4.33 1.59-4.33 4.46v2.52H6.51v3.32h2.91v8.02a12.1 12.1 0 0 0 3.58 0v-8.02h2.67z"
      />
    </svg>
  );
}

function ChatGptMark() {
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <path
        fill="#10A37F"
        d="M22.28 9.82a5.98 5.98 0 0 0-.51-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9 5.98 5.98 0 0 0 4.5 2.01 6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.73-7.07zM13.26 22.43a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.8.8 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.49 4.5zm-9.66-4.13a4.47 4.47 0 0 1-.54-3.01l.14.09 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06l-4.84 2.79a4.5 4.5 0 0 1-6.13-1.65zM2.34 7.9a4.49 4.49 0 0 1 2.37-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0l-4.83-2.79A4.5 4.5 0 0 1 2.34 7.9zm16.6 3.86-5.84-3.37 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.49 4.49 0 0 1-.68 8.1v-5.68a.79.79 0 0 0-.4-.68zm2.01-3.02-.14-.09-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66zM8.31 12.86l-2.02-1.16a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.8.8 0 0 0-.39.68zm1.1-2.37 2.6-1.5 2.61 1.5v3l-2.6 1.5-2.61-1.5z"
      />
    </svg>
  );
}

function GeminiMark() {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <defs>
        <linearGradient id={`gem-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1C7DF7" />
          <stop offset="52%" stopColor="#9B72CB" />
          <stop offset="100%" stopColor="#D96570" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#gem-${id})`}
        d="M12 1C12 7.2 7.2 12 1 12c6.2 0 11 4.8 11 11 0-6.2 4.8-11 11-11-6.2 0-11-4.8-11-11z"
      />
    </svg>
  );
}

function DuckDuckGoMark() {
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#DE5833" />
      <path
        fill="#FFFFFF"
        d="M9.6 6.2c-1.8 0-3.2 1.5-3.2 3.4 0 1.4.4 3.5.7 5.2.3 1.8.8 3.2 1.7 4.2h6.8c.4-1.3.4-2.8-.4-4.1-.7-1.1-1.6-2-2.2-3.4-.5-1.1-.6-2.4-1.1-3.5-.5-1.1-1.3-1.8-2.3-1.8z"
      />
      <path fill="#65BC46" d="M10.4 17.5l2-1.1 2 1.1-.6 1.8-1.4-.6-1.4.6z" />
      <path
        fill="#FBB03B"
        d="M12.2 11.3c1.6-.4 3.9-.5 5.1.1.8.4.9 1.1.2 1.6-1.1.7-3.4.9-5.3.7-.7-.1-1-.6-.8-1.3.1-.5.4-.9.8-1.1z"
      />
      <circle cx="10.8" cy="9.7" r="0.9" fill="#1D4E89" />
    </svg>
  );
}

function BingMark() {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <defs>
        <linearGradient id={`bing-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#008373" />
          <stop offset="100%" stopColor="#28B5A5" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#bing-${id})`}
        d="M5.2 2l3.9 1.4v13.5l5.4-3.1-2.6-1.2-1.7-4.2 8.6 3v4.4L9.1 22l-3.9-2.2V2z"
      />
    </svg>
  );
}

function ChromeMark() {
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      {/* Top Red */}
      <path fill="#EA4335" d="M12 0C7.42 0 3.45 2.57 1.45 6.34l4.76 8.24L12 6.5h10.7C20.72 2.64 16.67 0 12 0z" />
      {/* Bottom-left Green */}
      <path
        fill="#34A853"
        d="M1.45 6.34A11.95 11.95 0 0 0 0 12c0 6.13 4.6 11.18 10.53 11.91l4.76-8.24L6.21 14.58 1.45 6.34z"
      />
      {/* Right Yellow */}
      <path
        fill="#FBBC05"
        d="M22.7 6.5H12l3.29 9.17-4.76 8.24c.48.06.97.09 1.47.09 6.63 0 12-5.37 12-12 0-1.97-.48-3.84-1.3-5.5z"
      />
      {/* White ring + Blue center */}
      <circle cx="12" cy="12" r="5.5" fill="#FFFFFF" />
      <circle cx="12" cy="12" r="4.3" fill="#4285F4" />
    </svg>
  );
}

function SafariMark() {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <defs>
        <linearGradient id={`saf-${id}`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#26C6FF" />
          <stop offset="100%" stopColor="#1B6EF3" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="11.5" fill={`url(#saf-${id})`} />
      <circle cx="12" cy="12" r="9.6" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" strokeDasharray="1.1 2.25" />
      {/* Red NE needle */}
      <polygon points="12,12 17.8,6.2 13.7,13.7" fill="#FF3B30" />
      {/* White SW needle */}
      <polygon points="12,12 6.2,17.8 10.3,10.3" fill="#FFFFFF" />
      <polygon points="12,12 10.3,10.3 17.8,6.2" fill="#FF5E54" />
      <polygon points="12,12 13.7,13.7 6.2,17.8" fill="#E5E7EB" />
      <circle cx="12" cy="12" r="1.2" fill="#FFFFFF" />
    </svg>
  );
}

function FirefoxMark() {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <defs>
        <radialGradient id={`ff-orb-${id}`} cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#9059FF" />
          <stop offset="100%" stopColor="#3B1D8F" />
        </radialGradient>
        <linearGradient id={`ff-fox-${id}`} x1="80%" y1="10%" x2="15%" y2="90%">
          <stop offset="0%" stopColor="#FFDE3B" />
          <stop offset="48%" stopColor="#FF7139" />
          <stop offset="100%" stopColor="#D70022" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="11.2" fill={`url(#ff-fox-${id})`} />
      <circle cx="12.2" cy="12.6" r="6.1" fill={`url(#ff-orb-${id})`} />
      {/* Fox wrap & golden tail crest */}
      <path
        fill="#FFBD4F"
        d="M17.7 4.2c1.4 1.5 2.4 3.5 2.5 5.8.2 4.3-2.9 8.2-7.4 8.6-3.7.3-6.7-1.6-8-4.5 1.8 1.5 4.4 1.9 6.8 1 2.7-1 4.2-3.4 3.8-6-.3-1.9-1.8-3.4-3.7-3.7 2-.5 4.1-.2 6-1.2z"
      />
      <path
        fill="#FF4F5E"
        d="M5.4 6.1C3.2 8.2 2 11.2 2.4 14.5c.8 4.9 5.3 8.4 10.4 7.9-3.9-.6-6.9-3.7-7-7.7-.1-2.5 1-4.8 2.8-6.3-.9-.9-1.9-1.7-3.2-2.3z"
      />
    </svg>
  );
}

function EdgeMark() {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <defs>
        <linearGradient id={`edge-top-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#35C1F1" />
          <stop offset="100%" stopColor="#42E880" />
        </linearGradient>
        <linearGradient id={`edge-bot-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0C59A4" />
          <stop offset="100%" stopColor="#1B9CE2" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#edge-bot-${id})`}
        d="M21.4 17.7c-1.7 3.2-5.1 5.3-9 5.3-5.8 0-10.4-4.7-10.4-10.5 0-3.1 1.3-5.9 3.5-7.8-.7 1.7-.9 3.6-.3 5.5 1 3.3 4.1 5.6 7.7 5.6 2.9 0 5.5-1.1 8.5 1.9z"
      />
      <path
        fill={`url(#edge-top-${id})`}
        d="M12.4 1C6.8 1 2.2 5.4 2 11c.8-2.4 3.1-4.1 5.8-4.1 3.4 0 5.7 2.2 5.7 4.7 0 1.2-.5 2.1-1.3 2.7 3.6.7 7.6-.3 9.7-2.6.1-.4.1-.9.1-1.3C22 5.2 17.7 1 12.4 1z"
      />
    </svg>
  );
}

function SamsungInternetMark() {
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" fill="#7355F7" />
      <ellipse
        cx="12"
        cy="12"
        rx="11"
        ry="4.2"
        transform="rotate(-24 12 12)"
        fill="none"
        stroke="#A48DFF"
        strokeWidth="2.1"
      />
    </svg>
  );
}

function WindowsMark() {
  return (
    <svg className="okur-icon" viewBox="0 0 24 24" width={SIZE} height={SIZE} aria-hidden="true">
      <g fill="#0078D4">
        <rect x="2" y="2" width="9.5" height="9.5" rx="0.8" />
        <rect x="12.5" y="2" width="9.5" height="9.5" rx="0.8" />
        <rect x="2" y="12.5" width="9.5" height="9.5" rx="0.8" />
        <rect x="12.5" y="12.5" width="9.5" height="9.5" rx="0.8" />
      </g>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */

const SOURCE_SIMPLE_ICONS: Record<string, SimpleIcon> = {
  GitHub: siGithub,
  X: siX,
  "Brave Search": siBrave,
  Ecosia: siEcosia,
  Kagi: siKagi,
  Claude: siClaude,
  Perplexity: siPerplexity,
  Bluesky: siBluesky,
  DEV: siDevdotto,
  Medium: siMedium,
  Hashnode: siHashnode,
  Lobsters: siLobsters,
  "Product Hunt": siProducthunt,
  npm: siNpm,
  Substack: siSubstack,
};

export function SourceIcon({ source }: { source: string }) {
  if (source === DIRECT_SOURCE) {
    return <Link2 className="okur-icon okur-icon-muted" size={SIZE} aria-hidden="true" />;
  }
  switch (source) {
    case "Google":
      return <GoogleMark />;
    case "LinkedIn":
      return <LinkedInMark />;
    case "Hacker News":
      return <HackerNewsMark />;
    case "YouTube":
      return <YouTubeMark />;
    case "Reddit":
      return <RedditMark />;
    case "Facebook":
      return <FacebookMark />;
    case "ChatGPT":
      return <ChatGptMark />;
    case "Gemini":
      return <GeminiMark />;
    case "DuckDuckGo":
      return <DuckDuckGoMark />;
    case "Bing":
      return <BingMark />;
  }
  const brand = SOURCE_SIMPLE_ICONS[source];
  if (brand) return <SimpleBrand icon={brand} />;
  return <Globe className="okur-icon okur-icon-muted" size={SIZE} aria-hidden="true" />;
}

export function BrowserIcon({ browser }: { browser: string }) {
  switch (browser) {
    case "Chrome":
      return <ChromeMark />;
    case "Safari":
      return <SafariMark />;
    case "Firefox":
      return <FirefoxMark />;
    case "Edge":
      return <EdgeMark />;
    case "Samsung Internet":
      return <SamsungInternetMark />;
    case "Opera":
      return <SimpleBrand icon={siOpera} />;
    case "Brave":
      return <SimpleBrand icon={siBrave} />;
    case "Vivaldi":
      return <SimpleBrand icon={siVivaldi} />;
    default:
      return <Globe className="okur-icon okur-icon-muted" size={SIZE} aria-hidden="true" />;
  }
}

export function OsIcon({ os }: { os: string }) {
  switch (os) {
    case "macOS":
    case "iOS":
      return <SimpleBrand icon={siApple} />;
    case "Android":
      return <SimpleBrand icon={siAndroid} />;
    case "Linux":
      return <SimpleBrand icon={siLinux} />;
    case "ChromeOS":
      return <ChromeMark />;
    case "Windows":
      return <WindowsMark />;
    default:
      return <Monitor className="okur-icon okur-icon-muted" size={SIZE} aria-hidden="true" />;
  }
}

export function DeviceIcon({ device }: { device: string }) {
  const Icon = device === "mobile" ? Smartphone : device === "tablet" ? Tablet : Monitor;
  return <Icon className="okur-icon okur-icon-muted" size={SIZE} aria-hidden="true" />;
}

type FlagComponent = (props: React.SVGProps<SVGSVGElement> & { title?: string }) => React.ReactElement;

export function CountryFlag({ code }: { code: string | null }) {
  const upper = (code ?? "").trim().toUpperCase();
  const Flag = /^[A-Z]{2}$/.test(upper)
    ? ((Flags as unknown as Record<string, FlagComponent | undefined>)[upper] ?? null)
    : null;
  if (!Flag) return <Globe className="okur-icon okur-icon-muted" size={SIZE} aria-hidden="true" />;
  return <Flag className="okur-flag" aria-hidden="true" />;
}

export function deviceLabel(device: string): string {
  return device.charAt(0).toUpperCase() + device.slice(1);
}
