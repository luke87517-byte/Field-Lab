import type { MaterialDef, MaterialKey } from "./types";

// Normalized-unit material library. Values are tuned for visual clarity at the
// simulation's grid scale, not for engineering accuracy (see README).
export const MATERIAL_DEFAULTS: MaterialDef[] = [
  {
    key: "air",
    id: 0,
    name: "Air / Vacuum",
    eps: 1.0,
    sigma: 0.0,
    conductor: false,
    tint: [10, 14, 24],
    blurb: "Free space. Waves travel at full speed with no loss.",
  },
  {
    key: "metal",
    id: 1,
    name: "Metal Wall",
    eps: 1.0,
    sigma: 0.0,
    conductor: true,
    tint: [148, 163, 184],
    blurb: "Perfect conductor. The field cannot penetrate — waves reflect strongly.",
  },
  {
    key: "dielectric",
    id: 2,
    name: "Dielectric Block",
    eps: 4.0,
    sigma: 0.0,
    conductor: false,
    tint: [56, 189, 248],
    blurb: "Lossless high-permittivity medium. Waves slow down and bend.",
  },
  {
    key: "glass",
    id: 3,
    name: "Glass Block",
    eps: 2.3,
    sigma: 0.001,
    conductor: false,
    tint: [125, 211, 252],
    blurb: "Moderate permittivity, nearly lossless. Gentle refraction.",
  },
  {
    key: "water",
    id: 4,
    name: "Water Block",
    eps: 9.0,
    sigma: 0.06,
    conductor: false,
    tint: [59, 130, 246],
    blurb: "High permittivity with noticeable loss. Slows waves and heats up.",
  },
  {
    key: "silicon",
    id: 5,
    name: "Silicon Block",
    eps: 11.7,
    sigma: 0.01,
    conductor: false,
    tint: [167, 139, 250],
    blurb: "Very high permittivity. Strong slowing, strong internal reflection.",
  },
  {
    key: "absorber",
    id: 6,
    name: "Absorber Panel",
    eps: 2.0,
    sigma: 0.35,
    conductor: false,
    tint: [244, 114, 182],
    blurb: "Lossy material. Converts wave energy into heat instead of reflecting it.",
  },
];

export const MATERIAL_BY_KEY: Record<MaterialKey, MaterialDef> = Object.fromEntries(
  MATERIAL_DEFAULTS.map((m) => [m.key, m]),
) as Record<MaterialKey, MaterialDef>;

export const MATERIAL_BY_ID: MaterialDef[] = [...MATERIAL_DEFAULTS].sort((a, b) => a.id - b.id);
