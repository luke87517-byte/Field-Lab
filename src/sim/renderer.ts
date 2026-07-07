import type { FieldEngine } from "./engine";
import type { ViewMode } from "./types";

// Renders the simulation grid into an ImageData buffer (one pixel per cell).
// The display canvas then scales this up with smoothing for a soft, glowing
// look. Material edges are marked at full brightness so shapes stay crisp.

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function renderToImage(
  engine: FieldEngine,
  mode: ViewMode,
  image: ImageData,
  amplitude: number,
): void {
  const { w, h, ez, intensity, heat, mat } = engine;
  const data = image.data;
  const mats = engine.materials;
  const fieldGain = 1.6 / Math.max(0.05, amplitude);
  const intenGain = 5.5 / Math.max(0.0025, amplitude * amplitude);
  const heatScale = 0.35 / Math.max(0.02, amplitude * amplitude);

  for (let idx = 0; idx < w * h; idx++) {
    let r = 5;
    let g = 7;
    let b = 13;

    if (mode === "field" || mode === "detector") {
      const v = ez[idx] * fieldGain;
      if (v > 0) {
        const p = clamp01(v);
        const p2 = p * p;
        r = 5 + p2 * 190;
        g = 7 + p * 150 + p2 * 90;
        b = 13 + p * 242;
      } else if (v < 0) {
        const n = clamp01(-v);
        const n2 = n * n;
        r = 5 + n * 120 + n2 * 110;
        g = 7 + n * 26;
        b = 13 + n * 200 + n2 * 42;
      }
    } else if (mode === "intensity") {
      const t = clamp01(Math.sqrt(intensity[idx] * intenGain));
      r = 5 + t * t * 235;
      g = 7 + t * 205;
      b = 13 + 60 * t + t * 182;
    } else if (mode === "heat") {
      const t = 1 - Math.exp(-heat[idx] * heatScale);
      r = 5 + clamp01(t * 2.4) * 250;
      g = 7 + clamp01(t * 1.6 - 0.35) * 235;
      b = 13 + clamp01(t * 3.2 - 2.3) * 235;
    }

    const m = mat[idx];
    if (m !== 0) {
      const tint = mats[m].tint;
      if (mode === "material") {
        r = tint[0];
        g = tint[1];
        b = tint[2];
      } else {
        // Edge detection keeps object outlines visible under the waves.
        const x = idx % w;
        const y = (idx / w) | 0;
        const isEdge =
          (x > 0 && mat[idx - 1] !== m) ||
          (x < w - 1 && mat[idx + 1] !== m) ||
          (y > 0 && mat[idx - w] !== m) ||
          (y < h - 1 && mat[idx + w] !== m);
        const a = isEdge ? 0.85 : 0.2;
        r = r * (1 - a) + tint[0] * a;
        g = g * (1 - a) + tint[1] * a;
        b = b * (1 - a) + tint[2] * a;
      }
    } else if (mode === "material") {
      r = 10;
      g = 14;
      b = 24;
    }

    const o = idx * 4;
    data[o] = r;
    data[o + 1] = g;
    data[o + 2] = b;
    data[o + 3] = 255;
  }
}

/** Draw sources, detectors and the subtle grid on the scaled display canvas. */
export function drawOverlays(
  ctx: CanvasRenderingContext2D,
  engine: FieldEngine,
  scaleX: number,
  scaleY: number,
  mode: ViewMode,
): void {
  const W = engine.w * scaleX;
  const H = engine.h * scaleY;

  // Subtle lab grid.
  ctx.save();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.055)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  const stepCells = 14;
  for (let i = stepCells; i < engine.w; i += stepCells) {
    ctx.moveTo(i * scaleX, 0);
    ctx.lineTo(i * scaleX, H);
  }
  for (let j = stepCells; j < engine.h; j += stepCells) {
    ctx.moveTo(0, j * scaleY);
    ctx.lineTo(W, j * scaleY);
  }
  ctx.stroke();
  ctx.restore();

  // Sources: pulsing emitters.
  const pulse = 0.72 + 0.28 * Math.sin(engine.time * 0.12);
  for (const s of engine.sources) {
    const x = (s.x + 0.5) * scaleX;
    const y = (s.y + 0.5) * scaleY;
    const rad = 9 * pulse;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rad * 2.4);
    grad.addColorStop(0, "rgba(34, 211, 238, 0.95)");
    grad.addColorStop(0.4, "rgba(34, 211, 238, 0.35)");
    grad.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, rad * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e0faff";
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Detectors: numbered target rings.
  engine.detectors.forEach((d, i) => {
    const x = (d.x + 0.5) * scaleX;
    const y = (d.y + 0.5) * scaleY;
    const big = mode === "detector";
    ctx.strokeStyle = DETECTOR_COLORS[i % DETECTOR_COLORS.length];
    ctx.lineWidth = big ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.arc(x, y, big ? 12 : 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fill();
    ctx.font = "600 10px 'SF Mono', ui-monospace, monospace";
    ctx.fillText(`D${i + 1}`, x + (big ? 15 : 11), y - (big ? 10 : 7));
  });
}

export const DETECTOR_COLORS = ["#22d3ee", "#a78bfa", "#f472b6", "#4ade80", "#fbbf24", "#60a5fa"];
