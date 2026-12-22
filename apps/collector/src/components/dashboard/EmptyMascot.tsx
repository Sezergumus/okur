// SPDX-License-Identifier: AGPL-3.0-only

interface EmptyMascotProps {
  title?: React.ReactNode;
  children?: React.ReactNode;
  size?: "sm" | "md" | "lg";
}

const SIZES = {
  sm: 112,
  md: 168,
  lg: 220,
} as const;

/**
 * Editorial empty-state vignette: renders Concept A-Cute (India ink woodcut on
 * paper with `mix-blend-mode: multiply`) in Paper mode and Concept C-Cute
 * (vertical night-reading tunnel cross-section) in Night mode via pure CSS so
 * theme switches happen instantaneously without hydration flicker.
 */
export function EmptyMascot({ title, children, size = "md" }: EmptyMascotProps) {
  const px = SIZES[size];

  return (
    <div className={`okur-empty-mascot okur-empty-mascot-${size}`}>
      <div className="okur-empty-mascot-art" aria-hidden="true">
        <picture className="okur-mascot-light">
          <source srcSet="/mascot/mascot-paper.webp" type="image/webp" />
          <img
            src="/mascot/mascot-paper.png"
            alt=""
            width={px}
            height={px}
            loading="lazy"
            decoding="async"
          />
        </picture>
        <picture className="okur-mascot-dark">
          <source srcSet="/mascot/mascot-night.webp" type="image/webp" />
          <img
            src="/mascot/mascot-night.png"
            alt=""
            width={px}
            height={px}
            loading="lazy"
            decoding="async"
          />
        </picture>
      </div>
      <div className="okur-empty-mascot-copy">
        {title && <p className="okur-empty-mascot-title">{title}</p>}
        {children && <div className="okur-empty-mascot-body">{children}</div>}
      </div>
    </div>
  );
}
