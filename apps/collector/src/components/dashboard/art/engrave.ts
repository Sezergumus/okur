// SPDX-License-Identifier: AGPL-3.0-only
// The hand every drawing in the dashboard shares: seeded noise, tapering strokes, SVG helpers.

export const INK = "#14110d";
export const CREAM = "#f8ecd4";
const NS = "http://www.w3.org/2000/svg";

/** One decimal is plenty for a drawing and keeps the paths short. */
export const f1 = (v: number): string => v.toFixed(1);

export function svgEl(
  parent: Element,
  name: string,
  attrs: Record<string, string | number> = {},
  text?: string
): SVGElement {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (text !== undefined) node.textContent = text;
  parent.appendChild(node);
  return node;
}

export function rng(start: number): () => number {
  let seed = start;
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ease = (f: number): number => f * f * (3 - 2 * f);

export function noise1(seed: number): (x: number) => number {
  const r = rng(seed);
  const v = Array.from({ length: 512 }, () => r() * 2 - 1);
  return (x) => {
    const i = Math.floor(x);
    const f = ease(x - i);
    return v[i & 511]! * (1 - f) + v[(i + 1) & 511]! * f;
  };
}

/** Value noise in two directions, for strata that bend without ever crossing. */
export function noise2(seed: number): (x: number, y: number) => number {
  const r = rng(seed);
  const v = Float32Array.from({ length: 4096 }, () => r() * 2 - 1);
  const at = (a: number, b: number) => v[(a & 63) * 64 + (b & 63)]!;
  return (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const f = ease(x - i);
    const g = ease(y - j);
    return (
      (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) +
      (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g
    );
  };
}

/** An engraved line whose weight changes along the way. */
export function ribbon() {
  let d = "";
  let up = "";
  let down = "";
  const cut = () => {
    if (up) d += `M${up.slice(1)}${down}Z`;
    up = down = "";
  };
  return {
    add(x: number, y: number, weight: number) {
      up += `L${f1(x)} ${f1(y - weight / 2)}`;
      down = `L${f1(x)} ${f1(y + weight / 2)}${down}`;
    },
    cut,
    done(): string {
      cut();
      return d;
    },
  };
}

/** Empties a drawing and gives it one unit per CSS pixel. */
export function resetSvg(svg: SVGSVGElement, width: number, height: number): void {
  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${width} ${f1(height)}`);
  svg.style.height = `${height}px`;
}
