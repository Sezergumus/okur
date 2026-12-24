// SPDX-License-Identifier: AGPL-3.0-only
// Everything at and below the ground line: engraved rock, turf, shafts and rooms.
import { CREAM, f1, INK, noise1, noise2, rng, svgEl } from "./engrave";
import { lanternUrl } from "./lantern";

/** r: read to the end, s: skimmed, l: left early, p: no ending to reach, lit: light gathers at the bottom. */
export type ShaftKind = "r" | "s" | "l" | "p" | "lit";
export type Lamp = "on" | "off";

export interface Light {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Strength at the source. */
  k: number;
  /** How far it reaches. */
  s: number;
}

/** A box of words (x0, y0, x1, y1) where the engraving thins out. */
export type Quiet = [number, number, number, number];

const level = noise1(5);
const floorNoise = noise1(23);
const bend = noise2(71);
const grain = noise2(19);
const burin = noise2(44);

const skin = (G: number, x: number): number => G + level(x * 0.03) * 1.6;
const bed = (H: number, x: number): number =>
  H - 18 + level(x * 0.012 + 40) * 7 + level(x * 0.05) * 3;

/** Hand-dug outline: a rounded box walked at even steps and pushed around by noise. */
export function dugPath(x: number, y: number, w: number, h: number, seed: number, rough: number): string {
  const nz = noise1(seed);
  const R = Math.min(w, h) * 0.2;
  const step = 7;
  const a = w - 2 * R;
  const b = h - 2 * R;
  const c = (Math.PI * R) / 2;
  const sides = [a, c, b, c, a, c, b, c];
  const around = 2 * (a + b) + 4 * c;
  const walk = (from: number): [number, number, number, number] => {
    let d = from;
    let i = 0;
    while (i < 7 && d > sides[i]!) {
      d -= sides[i]!;
      i += 1;
    }
    const S = Math.sin(d / R);
    const C = Math.cos(d / R);
    switch (i) {
      case 0:
        return [x + R + d, y, 0, -1];
      case 1:
        return [x + w - R + S * R, y + R - C * R, S, -C];
      case 2:
        return [x + w, y + R + d, 1, 0];
      case 3:
        return [x + w - R + C * R, y + h - R + S * R, C, S];
      case 4:
        return [x + w - R - d, y + h, 0, 1];
      case 5:
        return [x + R - S * R, y + h - R + C * R, -S, C];
      case 6:
        return [x, y + h - R - d, -1, 0];
      default:
        return [x + R - C * R, y + R - S * R, -C, -S];
    }
  };
  const points: string[] = [];
  for (let s = 0; s < around - step; s += step) {
    const [px, py, nx, ny] = walk(s);
    const fade = Math.min(1, s / 60, (around - s) / 60);
    const push =
      (nz(s * 0.007) * 15 +
        nz(s * 0.024 + 90) * 7 +
        nz(s * 0.085 + 200) * 3 +
        nz(s * 0.21 + 300) * 1.4) *
      rough *
      fade;
    points.push(`${f1(px + nx * push)} ${f1(py + ny * push)}`);
  }
  return `M${points.join("L")}Z`;
}

/* The bends of the strata never change for a given width, so they are worked
   out once and kept. Heights count from the ground. */
interface Stratum {
  y: Float32Array;
  weight: Float32Array;
  base: Float32Array;
  low: number;
  high: number;
}
const strata = new Map<string, Stratum[]>();
const STEP_X = 6;

function stratum(w: number, step: number, tilt: number, seed: number, index: number): Stratum {
  const key = `${w}|${seed}`;
  let rows = strata.get(key);
  if (!rows) {
    const oldest = strata.keys().next().value;
    if (strata.size > 9 && oldest !== undefined) strata.delete(oldest);
    rows = [];
    strata.set(key, rows);
  }
  while (rows.length <= index) {
    const m = rows.length;
    const y0 = -60 + m * step;
    const count = Math.ceil((w + 12) / STEP_X) + 1;
    const y = new Float32Array(count);
    const weight = new Float32Array(count);
    const base = new Float32Array(count);
    let low = Infinity;
    let high = -Infinity;
    for (let k = 0; k < count; k += 1) {
      const px = -6 + k * STEP_X;
      const at =
        y0 +
        bend(px * 0.0021 + seed, y0 * 0.0032) * 42 +
        bend(px * 0.0075, y0 * 0.006 + 9) * 9 +
        (px - w / 2) * tilt;
      y[k] = at;
      weight[k] = (1 + 0.5 * burin(px * 0.021, m * 3.7)) * step;
      base[k] = 0.085 + 0.075 * grain(px * 0.006, at * 0.008);
      low = Math.min(low, at);
      high = Math.max(high, at);
    }
    rows.push({ y, weight, base, low, high });
  }
  return rows[index]!;
}

const lastDrawn = new WeakMap<HTMLCanvasElement, string>();
const TONES = 14;

/** The rock is engraved on a canvas behind the drawing. Lines thicken and turn to gold where light reaches them. */
export function drawRock(
  canvas: HTMLCanvasElement,
  w: number,
  G: number,
  H: number,
  lights: Light[],
  quiet: Quiet[] = []
): void {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const same = JSON.stringify([w, G, H, ratio, lights, quiet]);
  if (lastDrawn.get(canvas) === same) return;
  const x = canvas.getContext("2d");
  if (!x) return;
  lastDrawn.set(canvas, same);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(H * ratio);
  canvas.style.height = `${H}px`;
  x.setTransform(ratio, 0, 0, ratio, 0, 0);

  x.beginPath();
  for (let px = -8; px <= w + 8; px += 6) x.lineTo(px, skin(G, px));
  for (let px = w + 8; px >= -8; px -= 6) x.lineTo(px, bed(H, px));
  x.closePath();
  x.fillStyle = INK;
  x.fill();
  x.save();
  x.clip();

  const from = (q: Light, a: number, b: number): number => {
    const dx = a < q.x0 ? q.x0 - a : a > q.x1 ? a - q.x1 : 0;
    const dy = b < q.y0 ? q.y0 - b : b > q.y1 ? b - q.y1 : 0;
    return q.k * Math.exp(-(dx * dx * 0.62 + dy * dy) / (q.s * q.s));
  };
  const litAt = (a: number, b: number) =>
    Math.min(1, lights.reduce((most, q) => Math.max(most, from(q, a, b)), 0));
  const hush = (a: number, b: number): number => {
    let most = 0;
    for (const q of quiet) {
      const u = Math.max(q[0] - a, 0, a - q[2]);
      const v = Math.max(q[1] - b, 0, b - q[3]);
      if (u > 46 || v > 46) continue;
      const d = Math.sqrt(u * u + v * v);
      if (d < 46) most = Math.max(most, 0.5 + 0.5 * Math.cos((d / 46) * Math.PI));
    }
    return most;
  };

  const engrave = (step: number, tilt: number, seed: number) => {
    const paths = Array.from({ length: TONES }, () => new Path2D());
    const count = Math.ceil((w + 12) / STEP_X) + 1;
    const lit = new Float32Array(count);
    for (let i = 0; -60 + i * step < H - G + 60; i += 1) {
      const row = stratum(w, step, tilt, seed, i);
      if (row.high < 2 || row.low > H - G) continue;
      lit.fill(0);
      // Each light touches only the stretch of the line it can reach
      for (const q of lights) {
        if (G + row.high < q.y0 - q.s * 2.6 || G + row.low > q.y1 + q.s * 2.6) continue;
        const last = Math.min(count - 1, Math.ceil((q.x1 + q.s * 2.8 + 6) / STEP_X));
        for (let k = Math.max(0, Math.floor((q.x0 - q.s * 2.8 + 6) / STEP_X)); k <= last; k += 1) {
          const value = Math.min(1, from(q, -6 + k * STEP_X, G + row.y[k]!));
          if (value > lit[k]!) lit[k] = value;
        }
      }
      let top: number[] = [];
      let low: number[] = [];
      let tone = -1;
      const end = () => {
        if (top.length > 2) {
          const p = paths[tone]!;
          p.moveTo(top[0]!, top[1]!);
          for (let m = 2; m < top.length; m += 2) p.lineTo(top[m]!, top[m + 1]!);
          for (let m = low.length - 2; m >= 0; m -= 2) p.lineTo(low[m]!, low[m + 1]!);
          p.closePath();
        }
        top = [];
        low = [];
      };
      for (let k = 0; k < count; k += 1) {
        const depth = row.y[k]!;
        if (depth < 2 || depth > H - G) {
          end();
          tone = -1;
          continue;
        }
        const px = -6 + k * STEP_X;
        const py = G + depth;
        const weight = (row.base[k]! + lit[k]! * 0.5) * row.weight[k]! * (1 - 0.86 * hush(px, py));
        const half = Math.max(step * 0.035, Math.min(step * 0.8, weight)) / 2;
        const next = Math.min(TONES - 1, Math.floor(lit[k]! * TONES));
        if (next !== tone) {
          if (tone >= 0) {
            top.push(px, py - half);
            low.push(px, py + half);
            end();
          }
          tone = next;
        }
        top.push(px, py - half);
        low.push(px, py + half);
      }
      end();
    }
    paths.forEach((path, j) => {
      const u = j / (TONES - 1);
      const e = u ** 0.7;
      x.globalAlpha = 0.42 + 0.58 * Math.min(1, u * 1.6);
      x.fillStyle = `rgb(${Math.round(128 + 127 * e)},${Math.round(108 + 106 * e)},${Math.round(74 + 56 * e)})`;
      x.fill(path);
    });
    x.globalAlpha = 1;
  };

  engrave(7, 0, 0);

  // A second bed of rock, cut at another angle
  if (H - G > 230) {
    const seam = (px: number) =>
      G + (H - G) * 0.7 + level(px * 0.0052 + 11) * 20 + level(px * 0.021) * 5;
    x.beginPath();
    for (let px = -8; px <= w + 8; px += 6) x.lineTo(px, seam(px));
    x.lineTo(w + 8, H + 9);
    x.lineTo(-8, H + 9);
    x.closePath();
    x.save();
    x.clip();
    x.fillStyle = INK;
    x.fillRect(-9, G, w + 18, H);
    engrave(8.5, -0.045, 31);
    x.restore();
    for (let px = -6; px <= w; px += 6) {
      const py = seam(px);
      const lit = litAt(px, py) * (1 - hush(px, py));
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(px + 6.4, seam(px + 6));
      x.lineWidth = 1.1 + lit;
      x.strokeStyle = `rgba(${Math.round(140 + 115 * lit)},${Math.round(118 + 96 * lit)},${Math.round(84 + 50 * lit)},${0.5 + 0.5 * lit})`;
      x.stroke();
    }
  }
  x.restore();
  x.beginPath();
  for (let px = -8; px <= w + 8; px += 6) x.lineTo(px, bed(H, px) + 5 + floorNoise(px * 0.03) * 1.6);
  x.lineWidth = 1.4;
  x.strokeStyle = INK;
  x.stroke();
}

export function glow(x: number, w: number, y0: number, y1: number, k: number, s?: number): Light {
  return { x0: x, x1: x + w, y0, y1, k, s: s ?? Math.max(13, Math.min(64, w * 0.72)) };
}

/** The light one shaft gives to the rock around it. */
export function shaftLight(kind: ShaftKind, x: number, G: number, w: number, h: number, lamp?: Lamp): Light {
  if (lamp === "off") return glow(x, w, G, G + h, 0.05);
  if (lamp) return glow(x, w, G + h * 0.42, G + h * 0.82, 1.15, Math.max(80, w * 1.05));
  if (kind === "r") return glow(x, w, G, G + h, 0.5);
  if (kind === "lit") return glow(x, w, G + h * 0.55, G + h, 0.55);
  return glow(x, w, G, G + h, 0.12);
}

/** Turf in uneven clumps. `free` says where grass may grow. */
export function drawTurf(svg: SVGSVGElement, w: number, G: number, free: (x: number) => boolean): void {
  // The same sequence on every width, so the grass does not jump while resizing
  const r = rng(7);
  const clump = noise1(3);
  let blades = "";
  for (let x = -4; x < w + 4; x += 1.7 + r() * 3.2) {
    const c = Math.max(0, clump(x * 0.013) + 0.5);
    const u = r();
    const v = r();
    const q = r();
    const y = skin(G, x) + 2;
    const half = 0.8 + r();
    let len = 4 + u * 7 + c * c * 24 * v;
    let lean = (q - 0.45) * len * 0.9;
    if (!free(x)) {
      len = Math.min(len, 2.4);
      lean *= 0.2;
    }
    blades += `M${f1(x - half)} ${f1(y)}Q${f1(x + lean * 0.2)} ${f1(y - len * 0.6)} ${f1(x + lean)} ${f1(y - len)}Q${f1(x + lean * 0.35 + half)} ${f1(y - len * 0.5)} ${f1(x + half)} ${f1(y)}Z`;
  }
  svgEl(svg, "path", { d: blades, class: "grass" });
  let line = "";
  for (let x = -8; x <= w + 8; x += 6) line += `${line ? "L" : "M"}${x} ${f1(skin(G, x))}`;
  svgEl(svg, "path", { d: line, class: "now" });
}

const wall = (seed: number, y: number): number =>
  bend(seed * 3.1, y * 0.035) + bend(seed * 7.7 + 40, y * 0.11) * 0.5;

/** A shaft dug by hand: the walls wander a little, the depth is exact. */
export function shaftPath(x: number, y: number, w: number, h: number, seed: number): string {
  const r = Math.min(w * 0.48, h * 0.5, 30);
  const sway = Math.min(3.4, w * 0.045);
  const left: string[] = [];
  const right: string[] = [];
  for (let v = 0; v < h - r; v += 7) {
    const k = Math.min(1, v / 16);
    left.push(`${f1(x + wall(seed, v) * sway * k)} ${f1(y + v)}`);
    right.unshift(`${f1(x + w + wall(seed + 20, v) * sway * k)} ${f1(y + v)}`);
  }
  if (left.length === 0) left.push(`${f1(x)} ${f1(y)}`);
  if (right.length === 0) right.push(`${f1(x + w)} ${f1(y)}`);
  const a = x + wall(seed, h - r) * sway;
  const b = x + w + wall(seed + 20, h - r) * sway;
  const m = y + h;
  return (
    `M${left.join("L")}L${f1(a)} ${f1(m - r)}` +
    `C${f1(a)} ${f1(m - r * 0.42)} ${f1(a + (b - a) * 0.2)} ${f1(m)} ${f1(a + (b - a) * 0.48)} ${f1(m)}` +
    `C${f1(a + (b - a) * 0.8)} ${f1(m)} ${f1(b)} ${f1(m - r * 0.38)} ${f1(b)} ${f1(m - r)}` +
    `L${right.join("L")}Z`
  );
}

/** How far the curve at the bottom has eaten into a shaft of width w at depth v. */
function inset(w: number, h: number, v: number): number {
  const r = Math.min(w * 0.48, h * 0.5, 30);
  const q = (v - (h - r)) / r;
  return q <= 0 ? 0 : Math.min(w / 2, w * 0.5 * (1 - Math.max(0, 1 - q * q) ** 0.42));
}

type Along = (v: number, i: number) => number;

/** Strokes that run in from a wall and taper to nothing, like the shaded side of the sun. */
export function wallStrokes(
  x: number,
  y: number,
  w: number,
  h: number,
  side: 1 | -1,
  gap: number,
  length: Along,
  weight: Along
): string {
  let d = "";
  let i = 0;
  for (let v = gap * 0.8; v < h - 2; v += gap, i += 1) {
    const e = inset(w, h, v) + 1;
    const reach = length(v, i) - e * 0.6;
    if (reach < 2) continue;
    const a = side > 0 ? x + w - e : x + e;
    const q = a - side * reach;
    const t = weight(v, i) / 2;
    const m = (a * 1.4 + q) / 2.4;
    d += `M${f1(a)} ${f1(y + v - t)}Q${f1(m)} ${f1(y + v - t * 0.8)} ${f1(q)} ${f1(y + v)}Q${f1(m)} ${f1(y + v + t * 0.8)} ${f1(a)} ${f1(y + v + t)}Z`;
  }
  return d;
}

export interface ShaftOptions {
  /** Drawn with a heavier outline: the one being looked at. */
  selected?: boolean;
  /** Dashed outline: the visit is still going on. */
  open?: boolean;
  lamp?: Lamp;
}

export function drawShaft(
  svg: SVGSVGElement,
  kind: ShaftKind,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  options: ShaftOptions = {}
): void {
  const { selected, open, lamp } = options;
  const g = svgEl(svg, "g", { class: "hole" });
  g.style.transformOrigin = `0 ${y}px`;
  const d = shaftPath(x, y, w, h, seed);
  const big = w > 40;
  const gap = w > 70 ? 6 : w > 30 ? 5 : 4;
  const thin: Along = (_v, i) => gap * (0.34 + 0.16 * grain(i * 0.7, seed));
  const share =
    (part: (t: number) => number): Along =>
    (v, i) =>
      w * part(v / h) * (1 + 0.35 * grain(i * 0.9, seed + 5));

  if (kind === "r") {
    svgEl(g, "path", { d, fill: "var(--read)" });
    if (w > 8) {
      svgEl(g, "path", {
        d: wallStrokes(x, y, w, h, 1, gap, share((t) => 0.3 + 0.12 * t), thin),
        fill: "#cf9a26",
      });
    }
    if (big) {
      svgEl(g, "path", {
        d: wallStrokes(x, y, w, h, -1, gap * 2, share(() => 0.07), thin),
        fill: "#cf9a26",
      });
      svgEl(g, "path", { d, fill: "none", stroke: "var(--cream)", "stroke-width": selected ? 3.6 : 2 });
    }
    return;
  }

  svgEl(g, "path", { d, fill: "#0c0a07" });
  const lampAt = lamp ? h * 0.62 : 0;
  const near = (v: number): number => {
    if (lamp === "off") return 0;
    if (lamp) return Math.exp(-(((v - lampAt) / (w * 0.95)) ** 2));
    return kind === "lit" ? (v / h) ** 2.1 : 0;
  };
  if (kind === "s") {
    let ruled = "";
    let i = 0;
    for (let v = gap; v < h - 3; v += gap + 1, i += 1) {
      const e = inset(w, h, v) + 2;
      const t = 0.85 + 0.15 * grain(i * 0.8, seed);
      ruled += `M${f1(x + e)} ${f1(y + v)}Q${f1(x + w / 2)} ${f1(y + v - t * 2.2)} ${f1(x + w - e)} ${f1(y + v)}Q${f1(x + w / 2)} ${f1(y + v + t * 2.2)} ${f1(x + e)} ${f1(y + v)}Z`;
    }
    svgEl(g, "path", { d: ruled, fill: CREAM });
  } else {
    for (const side of [-1, 1] as const) {
      svgEl(g, "path", {
        d: wallStrokes(x, y, w, h, side, gap, share(() => (side > 0 ? 0.2 : 0.13)), () => gap * 0.22),
        fill: "#6f5f45",
      });
      if (lamp || kind === "lit") {
        svgEl(g, "path", {
          d: wallStrokes(
            x,
            y,
            w,
            h,
            side,
            gap,
            (v, i) => w * 0.52 * near(v) * (1 + 0.25 * grain(i * 0.9, seed + side)),
            (v) => gap * (0.15 + 0.62 * near(v))
          ),
          fill: lamp ? "#ffd884" : "var(--read)",
        });
      }
    }
  }
  svgEl(g, "path", {
    d,
    fill: "none",
    stroke: kind === "p" ? "var(--cream-2)" : "var(--cream)",
    "stroke-width": selected ? 3.6 : kind === "p" ? 1.4 : 2,
    "stroke-dasharray": open ? "5 6" : "none",
  });
  if (lamp) {
    const size = Math.min(w * 0.62, 86);
    const mid = x + w / 2;
    const top = y + lampAt - size * 1.1;
    svgEl(g, "path", {
      d: `M${f1(mid)} ${f1(y)}V${f1(top + 3)}`,
      stroke: "var(--cream)",
      "stroke-width": 1.6,
    });
    svgEl(g, "image", {
      href: lanternUrl(lamp === "on"),
      x: f1(mid - size / 2),
      y: f1(top),
      width: f1(size),
      height: f1(size * 1.75),
      class: "swing",
      style: `transform-origin:${f1(mid)}px ${f1(top)}px`,
    });
  }
}
