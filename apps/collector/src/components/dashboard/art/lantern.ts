// SPDX-License-Identifier: AGPL-3.0-only
// Hurricane lantern as a turned solid, shaded with engraved rings. Unlit, the glass is dark.
import { INK } from "./engrave";

const drawn = new Map<boolean, string>();

/** PNG data URI of the lantern, drawn once per state. Browser only. */
export function lanternUrl(lit: boolean): string {
  const known = drawn.get(lit);
  if (known) return known;

  const canvas = document.createElement("canvas");
  canvas.width = 264;
  canvas.height = 462;
  const x = canvas.getContext("2d", { willReadFrequently: true });
  if (!x) return "";
  x.setTransform(2, 0, 0, 2, 0, 0);
  x.lineCap = "round";
  x.lineJoin = "round";

  const rings = (
    y0: number,
    y1: number,
    radius: (t: number) => number,
    step: number,
    flat: number
  ) => {
    const at = (y: number) => radius((y - y0) / (y1 - y0));
    x.fillStyle = INK;
    x.beginPath();
    for (let y = y0; y <= y1; y += 1) x.lineTo(66 - at(y), y);
    for (let y = y1; y >= y0; y -= 1) x.lineTo(66 + at(y), y);
    x.closePath();
    x.fill();
    x.lineWidth = 5;
    x.strokeStyle = INK;
    x.stroke();
    x.strokeStyle = "#f3e3bd";
    for (let y = y0 + 1; y <= y1; y += step) {
      const r = at(y);
      for (let i = 0; i < 34; i += 1) {
        const u = -1 + i / 17;
        const weight =
          Math.max(0, 1 - Math.abs(u + 0.42) * 2.1) * 1.75 +
          Math.max(0, 1 - Math.abs(u - 0.74) * 5) * 0.95 +
          0.12;
        if (weight < 0.2) continue;
        const u2 = Math.min(1, u + 1 / 17);
        x.lineWidth = weight;
        x.beginPath();
        x.moveTo(66 + r * u, y + flat * r * Math.sqrt(Math.max(0, 1 - u * u)));
        x.lineTo(66 + r * u2, y + flat * r * Math.sqrt(Math.max(0, 1 - u2 * u2)));
        x.stroke();
      }
    }
  };
  const wire = (path: () => void, width: number) => {
    x.beginPath();
    path();
    x.lineWidth = width + 3;
    x.strokeStyle = INK;
    x.stroke();
    x.beginPath();
    path();
    x.lineWidth = Math.max(1, width - 1.2);
    x.strokeStyle = "#e8d3a0";
    x.stroke();
  };

  wire(() => x.arc(66, 10, 6.5, 0, 6.3), 2.4);
  wire(() => {
    x.moveTo(20, 96);
    x.bezierCurveTo(8, 44, 40, 18, 66, 17);
    x.bezierCurveTo(92, 18, 124, 44, 112, 96);
  }, 2);
  wire(() => {
    x.moveTo(40, 72);
    x.bezierCurveTo(14, 74, 18, 96, 18, 120);
    x.bezierCurveTo(18, 160, 18, 178, 34, 184);
  }, 5);
  wire(() => {
    x.moveTo(92, 72);
    x.bezierCurveTo(118, 74, 114, 96, 114, 120);
    x.bezierCurveTo(114, 160, 114, 178, 98, 184);
  }, 5);

  const glassWidth = (t: number) => 25 + 12 * Math.sin(Math.PI * Math.min(1, t * 1.04));
  const glass = () => {
    x.beginPath();
    for (let y = 0; y <= 62; y += 1) x.lineTo(66 - glassWidth(y / 62), 92 + y);
    for (let y = 62; y >= 0; y -= 1) x.lineTo(66 + glassWidth(y / 62), 92 + y);
    x.closePath();
  };
  glass();
  x.save();
  x.clip();
  const shine = x.createRadialGradient(66, 128, 4, 66, 126, 40);
  const tones = lit ? ["#fffdf0", "#ffe88a", "#f0b93a"] : ["#4a4335", "#3a3429", "#26221a"];
  tones.forEach((tone, i) => shine.addColorStop([0, 0.4, 1][i]!, tone));
  x.fillStyle = shine;
  x.fillRect(20, 88, 92, 72);
  x.strokeStyle = lit ? "#7d4f0c" : "#7b6d52";
  for (let k = 0; k < 7; k += 1) {
    for (const side of [-1, 1]) {
      x.lineWidth = 1.5 - k * 0.18;
      x.beginPath();
      for (let i = 0; i <= 62; i += 3) {
        x.lineTo(66 + side * glassWidth(i / 62) * (0.97 - k * 0.052 * (1 + k * 0.12)), 92 + i);
      }
      x.stroke();
    }
  }
  x.restore();
  glass();
  x.lineWidth = 2.6;
  x.strokeStyle = INK;
  x.stroke();

  if (lit) {
    x.beginPath();
    x.moveTo(66, 103);
    x.bezierCurveTo(68, 117, 79, 124, 77, 138);
    x.bezierCurveTo(76, 148, 56, 148, 55, 138);
    x.bezierCurveTo(54, 127, 66, 120, 66, 103);
    x.fillStyle = "#e98a13";
    x.fill();
    x.beginPath();
    x.moveTo(66, 120);
    x.bezierCurveTo(67, 128, 73, 132, 72, 139);
    x.bezierCurveTo(71, 146, 61, 146, 60, 139);
    x.bezierCurveTo(60, 133, 65, 129, 66, 120);
    x.fillStyle = "#fffdf0";
    x.fill();
  }

  wire(() => {
    x.moveTo(29, 122);
    x.quadraticCurveTo(66, 132, 103, 122);
  }, 1.2);
  rings(28, 42, (t) => 7 + 20 * Math.sqrt(t), 2.5, 0.1);
  rings(45, 63, () => 17, 2.6, 0.16);
  x.strokeStyle = INK;
  x.lineWidth = 3.2;
  for (let k = -2; k <= 2; k += 1) {
    x.beginPath();
    x.moveTo(66 + k * 6.6, 50);
    x.lineTo(66 + k * 6.6, 60);
    x.stroke();
  }
  rings(66, 82, (t) => 18 + 15 * t * t, 2.5, 0.12);
  rings(85, 90, () => 35, 2.4, 0.08);
  rings(155, 162, () => 29, 2.4, 0.1);
  rings(166, 204, (t) => 30 + 16 * Math.sin(Math.min(1, t * 1.15) * 1.57) ** 0.8, 2.7, 0.13);
  rings(207, 213, () => 48, 2.4, 0.06);

  const url = canvas.toDataURL();
  drawn.set(lit, url);
  return url;
}
