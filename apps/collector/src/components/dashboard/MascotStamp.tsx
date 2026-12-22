// SPDX-License-Identifier: AGPL-3.0-only

interface MascotStampProps {
  size?: number;
  className?: string;
}

/**
 * Concept B-Cute: Minimalist monoline digger brand stamp with round reading
 * glasses, short rounded snout, warm smile, and downward headlamp beam.
 * Uses CSS variables (--paper, --ink, --highlight) so it adapts automatically
 * between Paper and Night Reading themes even at 26px.
 */
export function MascotStamp({ size = 28, className }: MascotStampProps) {
  return (
    <svg
      viewBox="0 0 128 128"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      {/* Downward headlamp beam */}
      <polygon points="82,36 122,98 76,98" fill="var(--highlight)" />
      {/* Plump 3/4 bust with cute short rounded muzzle */}
      <path
        d="M 26 92 C 31 71, 35 55, 43 49 L 79 51 C 81 60, 91 64, 92 72 C 92 80, 81 85, 70 85 C 74 92, 78 99, 78 106 C 58 111, 37 104, 26 92 Z"
        fill="var(--paper)"
        stroke="var(--ink)"
        strokeWidth="6.5"
        strokeLinejoin="round"
      />
      {/* Shoulder contour */}
      <path
        d="M 41 86 C 48 91, 52 98, 53 106"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      {/* Round spectacles + lively eyes */}
      <path d="M 39 61 L 52 62" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" />
      <circle cx="62" cy="63" r="9.5" fill="var(--paper)" stroke="var(--ink)" strokeWidth="6" />
      <circle cx="80" cy="62.5" r="8" fill="var(--paper)" stroke="var(--ink)" strokeWidth="6" />
      <circle cx="63" cy="63.5" r="3.3" fill="var(--ink)" />
      <circle cx="80.5" cy="63" r="2.8" fill="var(--ink)" />
      {/* Cute round button nose & gentle smile */}
      <ellipse cx="92" cy="72" rx="5.6" ry="4.4" fill="var(--ink)" />
      <path
        d="M 65 77 Q 73 82 81 78"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="5.2"
        strokeLinecap="round"
      />
      {/* Vintage miner helmet & glowing lamp */}
      <path
        d="M 38 48 C 40 22, 81 22, 83 49 Z"
        fill="var(--paper)"
        stroke="var(--ink)"
        strokeWidth="6.5"
        strokeLinejoin="round"
      />
      <path
        d="M 57 26 C 63 31, 66 39, 67 48"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M 32 48 Q 61 54 89 49"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="7.5"
        strokeLinecap="round"
      />
      <ellipse
        cx="76"
        cy="38"
        rx="8.5"
        ry="10"
        fill="var(--highlight-bar)"
        stroke="var(--ink)"
        strokeWidth="6"
      />
    </svg>
  );
}
