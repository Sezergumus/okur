// SPDX-License-Identifier: AGPL-3.0-only
// The sky behind the top of every page: sun, clouds and birds by day, moon and stars by night.
import { CREAM, f1, noise1, resetSvg, ribbon, rng, svgEl } from "./engrave";

type Box = [number, number, number, number];
type Gap = (x: number, y: number) => number;

const BIRD =
  "M1 0C-3 -4 -9 -6.5 -17 -6C-11 -4.5 -7 -1.5 -3.5 2.5L-9 8.5L-3 5.8L-3.5 11L1.5 4C3.5 3 5.5 1.6 7.5 1.8L4.8 -.4C7 -5 11 -9.5 17 -12C9.5 -11 4 -6.5 1 0Z";

/** The sky is ruled in level lines that die out toward the sun, so its light is simply the paper left alone. */
function drawSun(group: Element, cx: number, cy: number, R: number, gap: Gap, W: number, ground: number) {
  const c = R * 0.76;
  const rb = ribbon();
  const nz = noise1(8);
  const reachNoise = noise1(33);
  const left = Math.max(R * 2.7, (W - cx) * 1.25);
  const right = Math.max(R * 4.2, (W - cx) * 1.7);
  for (let y = cy - R * 2.4, i = 0; y < ground - 4; y += 8.5, i += 1) {
    // Every line starts and stops where it likes, so the patch has no edge of its own
    const reach = 1 + reachNoise(i * 1.37 + 60) * 0.42;
    for (let x = Math.max(0, cx - left * 1.5); x <= W + 6; x += 5) {
      const dx = x - cx;
      const dy = y - cy;
      const ex = dx / (dx < 0 ? left * reach : right);
      const ey = dy / (dy < 0 ? R * 2.2 : (ground - cy) * 0.78);
      const q = Math.hypot(dx, dy * 1.08) / c;
      const weight =
        Math.min(1, (1 - Math.abs(ex) * Math.sqrt(Math.abs(ex)) - ey * ey) * 1.25) *
        Math.max(0, Math.min(1, (q - 1.16 - reachNoise(i * 2.7) * 0.09) / 1.25)) *
        (0.78 + nz(x * 0.006 + i * 6.1) * 0.5) *
        Math.max(0, Math.min(1, (gap(x, y) - 10) / 110));
      if (weight > 0.2) rb.add(x, y + nz(x * 0.004 + i * 0.21) * 2.2, Math.min(1.05, weight));
      else rb.cut();
    }
    rb.cut();
  }
  svgEl(group, "path", { d: rb.done(), class: "ruled" });
  svgEl(group, "circle", { cx: f1(cx), cy: f1(cy), r: f1(c), fill: "#f5dc6b" });
  // Turned like the moon: tapering strokes along the limb that faces away
  const tilt = svgEl(group, "g", { transform: `translate(${f1(cx)} ${f1(cy)}) rotate(38)` });
  const step = c / 17;
  let d = "";
  for (let y = -c + step * 0.6; y < c; y += step) {
    const round = 1 - (y * y) / c / c;
    const limb = Math.sqrt(c * c - y * y);
    const inner = limb * (1 - (0.56 + nz(y * 0.1 + 40) * 0.1) * round ** 0.8);
    const h = step * 0.3 * Math.sqrt(round);
    const edge = limb * 0.988;
    d += `M${f1(edge)} ${f1(y - h)}Q${f1(edge * 0.84)} ${f1(y - h * 0.8)} ${f1(inner)} ${f1(y)}Q${f1(edge * 0.84)} ${f1(y + h * 0.8)} ${f1(edge)} ${f1(y + h)}Z`;
  }
  svgEl(tilt, "path", { d, fill: "#d9a530" });
}

/** Heaps of a cloud as [across, up, radius], in units of half its width. */
const LARGE_CLOUD = [
  [-0.84, 0.07, 0.13], [-0.6, 0.17, 0.21], [-0.24, 0.33, 0.3], [0.2, 0.47, 0.33],
  [0.56, 0.25, 0.25], [0.84, 0.09, 0.15], [-0.42, 0.07, 0.2], [0.04, 0.17, 0.25],
  [0.4, 0.1, 0.21], [0.68, 0.03, 0.14], [-0.12, 0.02, 0.16],
] as const;
const SMALL_CLOUD = [
  [-0.68, 0.08, 0.17], [-0.36, 0.18, 0.23], [0.12, 0.33, 0.28], [0.54, 0.18, 0.22],
  [0.84, 0.05, 0.12], [-0.1, 0.06, 0.19], [0.34, 0.06, 0.19],
] as const;

/** Drawn like the moon: strokes run in from the side turned away from the sun and taper to nothing. */
function drawCloud(
  group: Element,
  cx: number,
  base: number,
  u: number,
  sunX: number,
  seed: number,
  shape: typeof LARGE_CLOUD | typeof SMALL_CLOUD
) {
  const nz = noise1(seed + 1);
  const shadeRight = sunX <= cx;
  const gap = Math.max(3, u / 29);
  const id = `okur-cloud-${seed}`;
  const heaps = shape.map((h, i) => ({
    x: cx + h[0] * u,
    y: base - h[1] * u,
    r: h[2] * u * (1 + nz(i * 3.7) * 0.05),
  }));
  const x0 = Math.min(...heaps.map((q) => q.x - q.r));
  const x1 = Math.max(...heaps.map((q) => q.x + q.r));
  const y0 = Math.min(...heaps.map((q) => q.y - q.r));
  const top = (x: number) => {
    let t = base;
    for (const q of heaps) {
      const d = q.r * q.r - (x - q.x) ** 2;
      if (d > 0) t = Math.min(t, q.y - Math.sqrt(d));
    }
    return t;
  };
  const spans = (y: number): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    let start: number | null = null;
    for (let x = x0 - 1; x <= x1 + 2; x += 1.5) {
      const t = top(x);
      const inside = y < base && y > t && t < base - 0.5;
      if (inside && start === null) start = x;
      if (!inside && start !== null) {
        out.push([start, x]);
        start = null;
      }
    }
    return out;
  };

  let outline = "";
  for (let x = x0; x <= x1 + 1.5; x += 1.5) {
    outline += `${outline ? "L" : "M"}${f1(Math.min(x, x1))} ${f1(top(Math.min(x, x1)))}`;
  }
  outline += `L${f1(x1)} ${f1(base)}L${f1(x0)} ${f1(base)}Z`;
  svgEl(group, "path", { d: outline, class: "puff" });
  svgEl(svgEl(svgEl(group, "defs"), "clipPath", { id }), "path", { d: outline });

  let d = "";
  for (let y = y0 + gap * 0.7, i = 0; y < base; y += gap, i += 1) {
    const all = spans(y);
    const s = shadeRight ? all[all.length - 1] : all[0];
    // A lobe is shaded only once it has some width
    if (!s || s[1] - s[0] < u * 0.16) continue;
    if (shadeRight ? s[1] < cx + u * 0.3 : s[0] > cx - u * 0.2) continue;
    const low = (y - y0) / (base - y0);
    const len = (s[1] - s[0]) * Math.min(0.9, 0.26 + low * 0.3 + nz(i * 0.55) * 0.15);
    if (len < 4) continue;
    const h = gap * (0.15 + low * 0.09);
    const a = shadeRight ? s[1] + 4 : s[0] - 4;
    const e = shadeRight ? a - len : a + len;
    const m = (a + e * 0.55) / 1.55;
    d += `M${f1(a)} ${f1(y - h)}Q${f1(m)} ${f1(y - h * 0.85)} ${f1(e)} ${f1(y)}Q${f1(m)} ${f1(y + h * 0.85)} ${f1(a)} ${f1(y + h)}Z`;
  }
  svgEl(group, "path", { d, class: "ink", "clip-path": `url(#${id})` });

  // Two loose strokes of shadow underneath
  const rb = ribbon();
  const r = rng(seed);
  const flat = noise1(9);
  for (let i = 0; i < 2; i += 1) {
    const w = u * (0.85 - i * 0.2) * (0.8 + r() * 0.35);
    const o = cx + (r() - 0.5) * u * 0.5;
    for (let x = -1; x <= 1.001; x += 0.08) {
      rb.add(o + x * w, base + 2 + i * 4 + flat(x * 2 + i * 7) * 1.1, Math.max(0.05, (1 - x * x) * (0.8 - i * 0.2)));
    }
    rb.cut();
  }
  svgEl(group, "path", { d: rb.done(), class: "cut" });
}

function drawMoon(group: Element, cx: number, cy: number, R: number) {
  const nz = noise1(17);
  const tilt = svgEl(group, "g", { transform: `translate(${f1(cx)} ${f1(cy)}) rotate(-24)` });
  const step = R / 17;
  let bright = "";
  let faint = "";
  for (let y = -R + step * 0.6; y < R; y += step) {
    const limb = Math.sqrt(R * R - y * y);
    const inner = limb * (0.34 + nz(y * 0.14 + 40) * 0.07);
    const w = step * 0.4;
    const m = limb * (0.72 + nz(y * 0.2 + 9) * 0.12);
    bright += `M${f1(limb)} ${f1(y - w)}Q${f1(m)} ${f1(y - w * 0.95)} ${f1(inner)} ${f1(y)}Q${f1(m)} ${f1(y + w * 0.95)} ${f1(limb)} ${f1(y + w)}Z`;
    faint += `M${f1(-limb)} ${f1(y)}H${f1(inner - R * 0.05)}`;
  }
  svgEl(tilt, "circle", { r: f1(R + 2), fill: "#232c47" });
  svgEl(tilt, "path", { d: faint, stroke: "#52608f", "stroke-width": f1(step * 0.2), fill: "none" });
  svgEl(tilt, "path", { d: bright, fill: CREAM });
  svgEl(tilt, "path", {
    d: `M0 ${f1(-R)}A${f1(R)} ${f1(R)} 0 0 1 0 ${f1(R)}`,
    fill: "none",
    stroke: CREAM,
    "stroke-width": 1.4,
    "stroke-linecap": "round",
  });
}

/** Boxes of everything written up there, so nothing is drawn behind words. */
function wordsInTheSky(): Box[] {
  const boxes: Box[] = [];
  const whole = "button,input,select,.code,span";
  document
    .querySelectorAll<HTMLElement>(
      ".top *,.bar-row *,.lede :is(h1,p,dt,dd,small,a,button),.portrait span,.login *,.sites :is(h1,h2,p,button,input,span,.code)"
    )
    .forEach((node) => {
      if (node.children.length > 0 && !node.matches("h1,p,.code,button,select")) return;
      let rects: DOMRect[];
      if (node.matches(whole)) {
        rects = [node.getBoundingClientRect()];
      } else {
        const range = document.createRange();
        range.selectNodeContents(node);
        rects = Array.from(range.getClientRects());
      }
      for (const b of rects) {
        if (b.width) boxes.push([b.left, b.top + window.scrollY, b.right, b.bottom + window.scrollY]);
      }
    });
  return boxes;
}

const lastSky = new WeakMap<SVGSVGElement, string>();

/** `tall` is the sign-in page, where the sky is most of the page. */
export function drawSky(svg: SVGSVGElement, pad: number, tall: boolean): void {
  const W = document.body.clientWidth;
  const wide = W > 700;
  const lede = document.querySelector("main .lede, main .sites");
  const H = tall
    ? window.innerHeight * 0.62
    : Math.min(lede ? lede.getBoundingClientRect().bottom + window.scrollY + 30 : 300, 460);
  const keep = wordsInTheSky();
  const same = JSON.stringify([W, Math.round(H), keep.map((b) => b.map(Math.round))]);
  if (lastSky.get(svg) === same) return;
  lastSky.set(svg, same);
  resetSvg(svg, W, H);

  const gap: Gap = (x, y) => {
    let most = 999;
    for (const k of keep) {
      most = Math.min(most, Math.hypot(Math.max(k[0] - x, 0, x - k[2]), Math.max(k[1] - y, 0, y - k[3])));
    }
    return most;
  };
  const r = rng(41);
  const night = svgEl(svg, "g", { class: "at-night" });
  const day = svgEl(svg, "g", { class: "at-day" });
  const R = tall ? (wide ? 96 : 44) : W > 1100 ? 64 : 46;
  const cx = tall ? W * 0.8 : W - pad - (W > 1100 ? 112 : 62);
  const cy = tall ? (wide ? window.innerHeight * 0.3 : 96) : W > 1100 ? 158 : 122;
  const orb = (wide || tall) && gap(cx, cy) > R * 0.8;

  if (orb) {
    drawMoon(svgEl(night, "g", { class: "orb" }), cx, cy, R * 1.04);
    drawSun(svgEl(day, "g", { class: "orb" }), cx, cy, R * 1.32, gap, W, H);
    const air = svgEl(day, "g", { class: "air" });
    drawCloud(air, cx + R * 0.5, cy + R * 1.12, R * 1.3, cx, 64, LARGE_CLOUD);
    if (gap(cx - R * 2.6, cy + R * 0.2) > R * 0.55 && gap(cx - R * 2.6, cy + R * 0.62) > R * 0.3) {
      drawCloud(air, cx - R * 2.6, cy + R * 0.62, R * 0.62, cx, 12, SMALL_CLOUD);
    }
    for (const [dx, dy, scale] of [[-2.6, -0.55, 0.8], [-3.15, -0.18, 0.55], [-2.1, -0.02, 0.5], [-3.7, -0.62, 0.42]] as const) {
      const x = cx + dx * R;
      const y = cy + dy * R;
      if (gap(x, y) < 34) continue;
      svgEl(day, "path", {
        d: BIRD,
        class: "bird",
        transform: `translate(${f1(x)} ${f1(y)}) rotate(${f1(r() * 26 - 20)}) scale(${scale})`,
      });
    }
  }

  let dots = "";
  let rays = "";
  const bright: Array<[number, number]> = [];
  let want = Math.round((W * H) / 9500);
  const tries = want * 3;
  for (let i = 0; i < tries && want > 0; i += 1) {
    const x = r() * W;
    const y = 8 + r() ** 1.1 * (H - 14);
    const size = 0.7 + r() ** 4 * 2;
    if (gap(x, y) < 20 || (orb && Math.hypot(x - cx, y - cy) < R * 1.3)) continue;
    want -= 1;
    const corners: string[] = [];
    for (let k = 0; k < 6; k += 1) {
      const angle = ((k + r() * 0.6) / 6) * 6.283;
      const reach = size * (0.75 + r() * 0.5);
      corners.push(`${f1(x + Math.cos(angle) * reach)} ${f1(y + Math.sin(angle) * reach)}`);
    }
    dots += `M${corners.join("L")}Z`;
    if (size > 1.6 && !bright.some((o) => Math.hypot(o[0] - x, o[1] - y) < 90)) {
      bright.push([x, y]);
      for (let k = 0; k < 3; k += 1) {
        const angle = k * 1.047 + r() * 0.3;
        const len = size * (1.9 + r() * 0.9);
        rays += `M${f1(x - Math.cos(angle) * len)} ${f1(y - Math.sin(angle) * len)}L${f1(x + Math.cos(angle) * len)} ${f1(y + Math.sin(angle) * len)}`;
      }
    }
  }
  svgEl(night, "path", { d: dots, fill: CREAM });
  svgEl(night, "path", { d: rays, stroke: CREAM, "stroke-width": 0.9, "stroke-linecap": "round", fill: "none" });
}
