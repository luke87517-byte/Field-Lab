import { MATERIAL_DEFAULTS } from "./materials";
import type {
  DetectorProbe,
  MaterialDef,
  MaterialKey,
  SimParams,
  WaveSource,
} from "./types";
import { DETECTOR_BUFFER } from "./types";

// 2D FDTD-style wave engine (TM mode: Ez, Hx, Hy) on a uniform Yee grid.
// Normalized units: dx = 1, c = 1, eps0 = mu0 = 1, dt = 0.5 (Courant number
// 0.5 < 1/sqrt(2), so the update is unconditionally stable in free space).
// Lossy media use the standard semi-implicit conductivity coefficients, and a
// graded "sponge" band around the edges absorbs outgoing waves so the domain
// behaves like open space.

const DT = 0.5;
const SPONGE = 14; // sponge band width in cells
const RAMP_STEPS = 70; // source soft-start length
// A soft (additive) source spreads its energy as it injects, so the resulting
// field is much weaker than the nominal amplitude. This gain restores the
// convention "amplitude 1.0 → near-field |Ez| ≈ 1".
const SOURCE_GAIN = 7;
const HEAT_GAIN = 0.55;
const FIELD_CEILING = 40; // safety clamp against numerical blow-ups

export class FieldEngine {
  readonly w: number;
  readonly h: number;

  ez: Float32Array;
  hx: Float32Array;
  hy: Float32Array;
  /** Material id per cell. */
  mat: Uint8Array;
  /** Time-averaged |Ez|^2 (exponential moving average). */
  intensity: Float32Array;
  /** Accumulated absorbed energy. */
  heat: Float32Array;

  private ca: Float32Array;
  private cb: Float32Array;
  private conductor: Uint8Array;
  private sigmaCell: Float32Array;
  /** Sponge profile: 0 in the interior, ->1 at the outer edge. */
  private spongeProfile: Float32Array;

  /** Live (editable) copies of the material library. */
  materials: MaterialDef[];

  sources: WaveSource[] = [];
  detectors: DetectorProbe[] = [];

  time = 0;
  maxField = 0;
  heatPeak = 0;
  energy = 0;

  private nextId = 1;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    const n = w * h;
    this.ez = new Float32Array(n);
    this.hx = new Float32Array(n);
    this.hy = new Float32Array(n);
    this.mat = new Uint8Array(n);
    this.intensity = new Float32Array(n);
    this.heat = new Float32Array(n);
    this.ca = new Float32Array(n);
    this.cb = new Float32Array(n);
    this.conductor = new Uint8Array(n);
    this.sigmaCell = new Float32Array(n);
    this.spongeProfile = new Float32Array(n);
    this.materials = MATERIAL_DEFAULTS.map((m) => ({ ...m }));

    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const d = Math.min(i, j, w - 1 - i, h - 1 - j);
        if (d < SPONGE) {
          const t = (SPONGE - d) / SPONGE;
          this.spongeProfile[j * w + i] = t * t;
        }
      }
    }
    this.recomputeCoefficients();
  }

  // ---- scene editing ------------------------------------------------------

  materialByKey(key: MaterialKey): MaterialDef {
    return this.materials.find((m) => m.key === key)!;
  }

  setMaterialProps(key: MaterialKey, eps: number, sigma: number): void {
    const m = this.materialByKey(key);
    m.eps = Math.max(1, eps);
    m.sigma = Math.max(0, sigma);
    this.recomputeCoefficients();
  }

  paint(cx: number, cy: number, radius: number, matId: number): void {
    const { w, h, mat } = this;
    const r2 = radius * radius;
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(w - 1, Math.ceil(cx + radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const y1 = Math.min(h - 1, Math.ceil(cy + radius));
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        const dx = i - cx;
        const dy = j - cy;
        if (dx * dx + dy * dy <= r2) mat[j * w + i] = matId;
      }
    }
    this.recomputeCoefficients();
  }

  paintLine(x0: number, y0: number, x1: number, y1: number, radius: number, matId: number): void {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      this.paintNoRecompute(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radius, matId);
    }
    this.recomputeCoefficients();
  }

  private paintNoRecompute(cx: number, cy: number, radius: number, matId: number): void {
    const { w, h, mat } = this;
    const r2 = radius * radius;
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(w - 1, Math.ceil(cx + radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const y1 = Math.min(h - 1, Math.ceil(cy + radius));
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        const dx = i - cx;
        const dy = j - cy;
        if (dx * dx + dy * dy <= r2) mat[j * w + i] = matId;
      }
    }
  }

  fillRect(x0: number, y0: number, x1: number, y1: number, matId: number): void {
    const { w, h, mat } = this;
    const ax = Math.max(0, Math.round(Math.min(x0, x1)));
    const bx = Math.min(w - 1, Math.round(Math.max(x0, x1)));
    const ay = Math.max(0, Math.round(Math.min(y0, y1)));
    const by = Math.min(h - 1, Math.round(Math.max(y0, y1)));
    for (let j = ay; j <= by; j++) {
      for (let i = ax; i <= bx; i++) mat[j * w + i] = matId;
    }
    this.recomputeCoefficients();
  }

  fillCircle(cx: number, cy: number, r: number, matId: number): void {
    this.paint(cx, cy, r, matId);
  }

  /** Fill the intersection of two circles — a classic biconvex lens shape. */
  fillLens(cx: number, cy: number, r: number, offset: number, matId: number): void {
    const { w, h, mat } = this;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const d1 = (i - (cx - offset)) ** 2 + (j - cy) ** 2;
        const d2 = (i - (cx + offset)) ** 2 + (j - cy) ** 2;
        if (d1 <= r * r && d2 <= r * r) mat[j * w + i] = matId;
      }
    }
    this.recomputeCoefficients();
  }

  addSource(x: number, y: number, phase = 0): WaveSource {
    const s: WaveSource = { id: this.nextId++, x: Math.round(x), y: Math.round(y), phase };
    this.sources.push(s);
    return s;
  }

  addDetector(x: number, y: number): DetectorProbe {
    const d: DetectorProbe = {
      id: this.nextId++,
      x: Math.round(x),
      y: Math.round(y),
      samples: new Float32Array(DETECTOR_BUFFER),
      cursor: 0,
      filled: false,
      peak: 0,
      sum: 0,
      count: 0,
    };
    this.detectors.push(d);
    return d;
  }

  /** Erase material back to air and remove nearby sources/detectors. */
  eraseAt(cx: number, cy: number, radius: number): void {
    this.paintNoRecompute(cx, cy, radius, 0);
    const r2 = (radius + 2) ** 2;
    this.sources = this.sources.filter((s) => (s.x - cx) ** 2 + (s.y - cy) ** 2 > r2);
    this.detectors = this.detectors.filter((d) => (d.x - cx) ** 2 + (d.y - cy) ** 2 > r2);
    this.recomputeCoefficients();
  }

  removeDetector(id: number): void {
    this.detectors = this.detectors.filter((d) => d.id !== id);
  }

  /** Zero all fields/heat but keep the scene (materials, sources, detectors). */
  resetFields(): void {
    this.ez.fill(0);
    this.hx.fill(0);
    this.hy.fill(0);
    this.intensity.fill(0);
    this.heat.fill(0);
    this.time = 0;
    this.maxField = 0;
    this.heatPeak = 0;
    this.energy = 0;
    for (const d of this.detectors) {
      d.samples.fill(0);
      d.cursor = 0;
      d.filled = false;
      d.peak = 0;
      d.sum = 0;
      d.count = 0;
    }
  }

  /** Wipe everything back to empty air. */
  clearScene(): void {
    this.mat.fill(0);
    this.sources = [];
    this.detectors = [];
    this.resetFields();
    this.recomputeCoefficients();
  }

  recomputeCoefficients(): void {
    const { w, h, mat, ca, cb, conductor, sigmaCell } = this;
    const byId = this.materials;
    for (let idx = 0; idx < w * h; idx++) {
      const m = byId[mat[idx]] ?? byId[0];
      conductor[idx] = m.conductor ? 1 : 0;
      sigmaCell[idx] = m.conductor ? 0 : m.sigma;
      const eps = m.eps;
      const loss = (m.sigma * DT) / (2 * eps);
      ca[idx] = (1 - loss) / (1 + loss);
      cb[idx] = DT / eps / (1 + loss);
    }
  }

  // ---- time stepping ------------------------------------------------------

  step(p: SimParams): void {
    const { w, h, ez, hx, hy, ca, cb, conductor, sigmaCell, spongeProfile, intensity, heat } =
      this;

    // H-field update from the curl of Ez.
    for (let j = 0; j < h - 1; j++) {
      const row = j * w;
      for (let i = 0; i < w; i++) {
        const idx = row + i;
        hx[idx] -= DT * (ez[idx + w] - ez[idx]);
      }
    }
    for (let j = 0; j < h; j++) {
      const row = j * w;
      for (let i = 0; i < w - 1; i++) {
        const idx = row + i;
        hy[idx] += DT * (ez[idx + 1] - ez[idx]);
      }
    }

    // E-field update from the curl of H, with per-cell loss coefficients.
    for (let j = 1; j < h; j++) {
      const row = j * w;
      for (let i = 1; i < w; i++) {
        const idx = row + i;
        if (conductor[idx]) {
          ez[idx] = 0;
          continue;
        }
        ez[idx] =
          ca[idx] * ez[idx] +
          cb[idx] * (hy[idx] - hy[idx - 1] - (hx[idx] - hx[idx - w]));
      }
    }

    // Soft sources with a smooth ramp so switching on doesn't ring.
    const env = Math.min(1, this.time / RAMP_STEPS);
    const omega = 2 * Math.PI * p.frequency;
    for (const s of this.sources) {
      const idx = s.y * w + s.x;
      if (idx >= 0 && idx < ez.length && !conductor[idx]) {
        ez[idx] += SOURCE_GAIN * p.amplitude * env * Math.sin(omega * this.time + s.phase);
      }
    }

    // Boundary sponge: graded absorption keeps the domain quiet and stable.
    const dampAmt = 0.04 + 0.22 * p.damping;
    for (let j = 0; j < h; j++) {
      const row = j * w;
      const edge = Math.min(j, h - 1 - j) < SPONGE;
      for (let i = 0; i < w; i++) {
        const idx = row + i;
        const sp = spongeProfile[idx];
        if (sp === 0) {
          if (!edge && i >= SPONGE && i < w - SPONGE) i = w - SPONGE - 1; // skip interior run
          continue;
        }
        const f = 1 - dampAmt * sp;
        ez[idx] *= f;
        hx[idx] *= f;
        hy[idx] *= f;
      }
    }

    // Diagnostics + heat accumulation. Cooling maps to a per-step retention.
    const cool = 1 - 0.00015 - 0.01 * p.cooling * p.cooling;
    let maxAbs = 0;
    let energySum = 0;
    let heatMax = 0;
    for (let idx = 0; idx < w * h; idx++) {
      const e = ez[idx];
      const e2 = e * e;
      intensity[idx] += (e2 - intensity[idx]) * 0.05;
      energySum += intensity[idx];
      const sg = sigmaCell[idx];
      let hval = heat[idx] * cool;
      if (sg > 0) hval += sg * e2 * DT * HEAT_GAIN;
      heat[idx] = hval;
      if (hval > heatMax) heatMax = hval;
      const a = e2 > 0 ? Math.abs(e) : 0;
      if (a > maxAbs) maxAbs = a;
    }
    this.maxField = maxAbs;
    this.energy = energySum;
    this.heatPeak = heatMax;

    // Safety valve: if anything ever runs away numerically, rescale in place.
    if (maxAbs > FIELD_CEILING) {
      const k = FIELD_CEILING / maxAbs;
      for (let idx = 0; idx < w * h; idx++) {
        ez[idx] *= k;
        hx[idx] *= k;
        hy[idx] *= k;
      }
    }

    // Detector sampling.
    for (const d of this.detectors) {
      const v = ez[d.y * w + d.x];
      d.samples[d.cursor] = v;
      d.cursor = (d.cursor + 1) % d.samples.length;
      if (d.cursor === 0) d.filled = true;
      const inten = v * v;
      if (inten > d.peak) d.peak = inten;
      d.sum += inten;
      d.count++;
    }

    this.time++;
  }

  // ---- serialization ------------------------------------------------------

  serialize(params: SimParams, preset: string | null): string {
    return JSON.stringify({
      app: "FieldLab",
      version: 1,
      w: this.w,
      h: this.h,
      preset,
      params,
      materials: this.materials.map(({ key, eps, sigma }) => ({ key, eps, sigma })),
      mat: Array.from(this.mat),
      sources: this.sources.map(({ x, y, phase }) => ({ x, y, phase })),
      detectors: this.detectors.map(({ x, y }) => ({ x, y })),
    });
  }

  loadScene(data: {
    w: number;
    h: number;
    mat: number[];
    sources: { x: number; y: number; phase?: number }[];
    detectors: { x: number; y: number }[];
    materials?: { key: MaterialKey; eps: number; sigma: number }[];
  }): boolean {
    if (data.w !== this.w || data.h !== this.h || data.mat.length !== this.w * this.h) {
      return false;
    }
    this.clearScene();
    this.mat.set(data.mat);
    if (data.materials) {
      for (const mm of data.materials) {
        const m = this.materials.find((x) => x.key === mm.key);
        if (m && !m.conductor) {
          m.eps = mm.eps;
          m.sigma = mm.sigma;
        }
      }
    }
    for (const s of data.sources) this.addSource(s.x, s.y, s.phase ?? 0);
    for (const d of data.detectors) this.addDetector(d.x, d.y);
    this.recomputeCoefficients();
    return true;
  }
}

export const QUALITY_GRID: Record<string, { w: number; h: number }> = {
  low: { w: 168, h: 112 },
  medium: { w: 252, h: 168 },
  high: { w: 336, h: 224 },
};
