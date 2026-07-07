import type { FieldEngine } from "./engine";
import { MATERIAL_BY_KEY } from "./materials";
import type { SimParams } from "./types";

// Preset experiments. All geometry is expressed in normalized [0..1]
// coordinates so presets work at every grid resolution / quality level.

export interface Preset {
  id: string;
  name: string;
  /** Parameter overrides applied when the preset loads. */
  params: Partial<SimParams>;
  build: (e: FieldEngine) => void;
}

const M = (key: keyof typeof MATERIAL_BY_KEY) => MATERIAL_BY_KEY[key].id;

export const PRESETS: Preset[] = [
  {
    id: "metal-wall",
    name: "Wave Hits Metal Wall",
    params: { frequency: 0.028, amplitude: 1.0 },
    build: (e) => {
      const { w, h } = e;
      e.addSource(w * 0.2, h * 0.5);
      e.fillRect(w * 0.62, h * 0.14, w * 0.62 + 3, h * 0.86, M("metal"));
      e.addDetector(w * 0.42, h * 0.5);
      e.addDetector(w * 0.8, h * 0.5);
    },
  },
  {
    id: "double-slit",
    name: "Double-Slit Interference",
    params: { frequency: 0.034, amplitude: 1.0 },
    build: (e) => {
      const { w, h } = e;
      e.addSource(w * 0.14, h * 0.5);
      const x = Math.round(w * 0.44);
      const slit = Math.max(3, Math.round(h * 0.035));
      const c1 = Math.round(h * 0.41);
      const c2 = Math.round(h * 0.59);
      e.fillRect(x, 0, x + 2, c1 - slit, M("metal"));
      e.fillRect(x, c1 + slit, x + 2, c2 - slit, M("metal"));
      e.fillRect(x, c2 + slit, x + 2, h - 1, M("metal"));
      e.addDetector(w * 0.78, h * 0.5);
      e.addDetector(w * 0.78, h * 0.3);
      e.addDetector(w * 0.78, h * 0.7);
    },
  },
  {
    id: "antenna",
    name: "Antenna Radiation",
    params: { frequency: 0.04, amplitude: 0.9 },
    build: (e) => {
      const { w, h } = e;
      // Three in-phase elements spaced ~half a wavelength: a broadside array.
      const spacing = h * 0.09;
      e.addSource(w * 0.5, h * 0.5 - spacing);
      e.addSource(w * 0.5, h * 0.5);
      e.addSource(w * 0.5, h * 0.5 + spacing);
      e.addDetector(w * 0.85, h * 0.5);
      e.addDetector(w * 0.5, h * 0.12);
    },
  },
  {
    id: "lens",
    name: "Dielectric Lens",
    params: { frequency: 0.036, amplitude: 1.0 },
    build: (e) => {
      const { w, h } = e;
      e.addSource(w * 0.12, h * 0.5);
      e.fillLens(w * 0.45, h * 0.5, h * 0.42, h * 0.24, M("dielectric"));
      e.addDetector(w * 0.78, h * 0.5);
      e.addDetector(w * 0.78, h * 0.22);
    },
  },
  {
    id: "waveguide",
    name: "Waveguide",
    params: { frequency: 0.042, amplitude: 1.0 },
    build: (e) => {
      const { w, h } = e;
      const top = h * 0.42;
      const bot = h * 0.58;
      e.fillRect(w * 0.08, top - 3, w * 0.92, top, M("metal"));
      e.fillRect(w * 0.08, bot, w * 0.92, bot + 3, M("metal"));
      e.addSource(w * 0.12, h * 0.5);
      e.addDetector(w * 0.55, h * 0.5);
      e.addDetector(w * 0.88, h * 0.5);
    },
  },
  {
    id: "cavity",
    name: "Microwave Cavity",
    params: { frequency: 0.03, amplitude: 0.8, cooling: 0.15 },
    build: (e) => {
      const { w, h } = e;
      const x0 = w * 0.3;
      const x1 = w * 0.7;
      const y0 = h * 0.24;
      const y1 = h * 0.76;
      e.fillRect(x0, y0, x1, y0 + 3, M("metal"));
      e.fillRect(x0, y1 - 3, x1, y1, M("metal"));
      e.fillRect(x0, y0, x0 + 3, y1, M("metal"));
      e.fillRect(x1 - 3, y0, x1, y1, M("metal"));
      // A small water load inside the cavity shows where heat builds up.
      e.fillCircle(w * 0.58, h * 0.62, h * 0.05, M("water"));
      e.addSource(w * 0.42, h * 0.42);
      e.addDetector(w * 0.6, h * 0.5);
    },
  },
  {
    id: "absorber",
    name: "Absorber / Stealth Material",
    params: { frequency: 0.03, amplitude: 1.0, cooling: 0.1 },
    build: (e) => {
      const { w, h } = e;
      e.addSource(w * 0.15, h * 0.5);
      // Top target: bare metal plate. Bottom target: metal behind an absorber
      // coating — compare the reflected field from each.
      const plateX = Math.round(w * 0.64);
      e.fillRect(plateX, h * 0.12, plateX + 3, h * 0.46, M("metal"));
      e.fillRect(plateX, h * 0.54, plateX + 3, h * 0.88, M("metal"));
      e.fillRect(plateX - 7, h * 0.54, plateX, h * 0.88, M("absorber"));
      // Probes sit a quarter wavelength (~4 cells at f=0.03) in front of each
      // target: an antinode of the reflected standing wave for the bare plate.
      e.addDetector(plateX - 4, h * 0.29);
      e.addDetector(plateX - 7 - 4, h * 0.71);
    },
  },
  {
    id: "photonic",
    name: "Photonic Crystal Toy Model",
    params: { frequency: 0.038, amplitude: 1.0 },
    build: (e) => {
      const { w, h } = e;
      e.addSource(w * 0.12, h * 0.5);
      const pitch = Math.max(7, Math.round(w * 0.034));
      const r = Math.max(2, Math.round(pitch * 0.27));
      for (let x = Math.round(w * 0.42); x < w * 0.78; x += pitch) {
        for (let y = Math.round(h * 0.1); y < h * 0.9; y += pitch) {
          e.fillCircle(x, y, r, M("silicon"));
        }
      }
      e.addDetector(w * 0.32, h * 0.5);
      e.addDetector(w * 0.88, h * 0.5);
    },
  },
];

export const PRESET_BY_ID: Record<string, Preset> = Object.fromEntries(
  PRESETS.map((p) => [p.id, p]),
);
