// Shared simulation types.

export type MaterialKey =
  | "air"
  | "metal"
  | "dielectric"
  | "glass"
  | "water"
  | "silicon"
  | "absorber";

export interface MaterialDef {
  key: MaterialKey;
  /** Numeric id stored in the material grid. */
  id: number;
  name: string;
  /** Relative permittivity (normalized units, eps0 = 1). */
  eps: number;
  /** Conductivity / loss term (normalized units). */
  sigma: number;
  /** Perfect electric conductor — field is pinned to zero. */
  conductor: boolean;
  /** Display tint [r, g, b] 0-255. */
  tint: [number, number, number];
  blurb: string;
}

export type ToolKey = MaterialKey | "source" | "detector" | "erase";

export type ViewMode = "field" | "intensity" | "heat" | "material" | "detector";

export interface WaveSource {
  id: number;
  x: number;
  y: number;
  /** Phase offset in radians. */
  phase: number;
}

export interface DetectorProbe {
  id: number;
  x: number;
  y: number;
  /** Ring buffer of recent Ez samples. */
  samples: Float32Array;
  cursor: number;
  filled: boolean;
  peak: number;
  sum: number;
  count: number;
}

export interface SimParams {
  /** Source frequency, cycles per time step (dimensionless). */
  frequency: number;
  /** Source amplitude. */
  amplitude: number;
  /** Simulation steps advanced per animation frame. */
  speed: number;
  /** Boundary sponge strength 0..1. */
  damping: number;
  /** Heat cooling rate 0..1 (fraction retained tuning). */
  cooling: number;
  /** Brush radius in cells for material painting. */
  brushRadius: number;
}

export type Quality = "low" | "medium" | "high";

export interface SimStats {
  step: number;
  energy: number;
  maxField: number;
  heatPeak: number;
  fps: number;
  wavelengthCells: number;
  sources: number;
  detectors: number;
}

export const DETECTOR_BUFFER = 260;
