import type { FieldEngine } from "./engine";
import type { ViewMode } from "./types";

// Rule-based "What's happening?" text. No AI API — just physics notes keyed
// to the active preset, the current view mode, and what's placed in the scene.

const PRESET_TEXT: Record<string, string[]> = {
  "metal-wall": [
    "A single source emits circular wavefronts that travel until they hit the metal wall.",
    "Conductive metal pins the electric field to zero at its surface, so the wave cannot penetrate — nearly all the energy reflects back.",
    "The reflected wave overlaps the incoming wave, creating a standing-wave pattern in front of the wall: bright bands where they add, dark bands where they cancel. Detector D2 behind the wall reads almost nothing, while D1 in front sees the interference.",
  ],
  "double-slit": [
    "Plane-like wavefronts reach a metal barrier with two narrow openings.",
    "Each slit acts as a new point source (Huygens' principle). The two re-emitted waves overlap on the far side.",
    "Where crests meet crests the waves add (constructive interference — bright fringes); where a crest meets a trough they cancel (destructive interference — dark fringes). Compare detectors D1–D3 at different angles: their signal strengths follow the fringe pattern.",
  ],
  antenna: [
    "Three in-phase sources spaced about half a wavelength apart form a simple broadside antenna array.",
    "Along the horizontal axis, the three waves arrive in step and reinforce each other — that's the main radiation lobe.",
    "At steeper angles, path differences push the waves out of phase and they partially cancel, carving nulls between weaker side lobes. Switch to Intensity view to see the beam shape clearly.",
  ],
  lens: [
    "The lens is a high-permittivity dielectric. Inside it, the wave travels slower (v = c/√ε).",
    "The thick center delays the wavefront more than the thin edges, so the wavefront curves inward — the same reason optical lenses focus light.",
    "Beyond the lens the wave converges toward a focal region where intensity peaks. Detector D1 near the focus should read much more than D2 off-axis.",
  ],
  waveguide: [
    "Two parallel metal plates form a guide that traps the wave between them.",
    "The field must be zero at each metal surface, so only certain cross-channel patterns (modes) can propagate.",
    "Instead of spreading in all directions, the energy is channeled down the guide — compare D2 at the far end with how quickly a free-space wave would have decayed over the same distance.",
  ],
  cavity: [
    "The closed metal box traps the wave completely — energy pumped in by the source cannot escape.",
    "Reflections from all four walls overlap and build up standing waves: fixed bright spots (antinodes) and permanently dark spots (nodes).",
    "The water block absorbs energy and heats up — but only where it overlaps an antinode. Switch to Heat view: this is essentially why microwave ovens have hot and cold spots (and use a turntable).",
  ],
  absorber: [
    "Two identical metal plates face the source — but the lower one is coated with a lossy absorber layer.",
    "The bare plate (top) reflects almost everything, setting up strong standing waves in front of it — detector D1 sees a strong return.",
    "The coated plate (bottom) converts most of the incoming energy to heat inside the absorber before it can reflect — D2 sees a much weaker return. This is the core idea behind anechoic chamber lining and radar-absorbent coatings.",
  ],
  photonic: [
    "A regular lattice of high-permittivity rods scatters the wave at every row.",
    "When the lattice spacing is comparable to the wavelength, the many small reflections interfere. For some frequencies they add up destructively in the forward direction — a band gap — and the wave is strongly rejected.",
    "Compare D1 (in front of the crystal) with D2 (behind it), then sweep the frequency slider: at some frequencies the crystal transmits, at others it blocks. Real photonic crystals use this to steer and confine light.",
  ],
};

const VIEW_TEXT: Record<ViewMode, string> = {
  field:
    "Field view shows the instantaneous electric field: cyan is positive, violet is negative. You are watching the actual oscillation of the wave.",
  intensity:
    "Intensity view shows time-averaged field strength (∝ |E|²). Steady bright and dark regions reveal interference patterns and standing waves that are hard to see in the raw oscillation.",
  heat:
    "Heat view shows accumulated absorbed energy. Only lossy materials (water, absorber, silicon, glass) convert field energy to heat — hotspots appear where strong fields overlap lossy material. The cooling-rate slider makes heat fade over time.",
  material:
    "Material map shows what each cell is made of. Grey is metal (perfect conductor); blues and violets are dielectrics with different permittivities; pink is absorber.",
  detector:
    "Detector view highlights the probes. Each probe records the local field over time — watch the live traces in the panel on the right and compare peak / average intensity between locations.",
};

export function explain(
  engine: FieldEngine,
  presetId: string | null,
  mode: ViewMode,
): string[] {
  const parts: string[] = [];

  if (presetId && PRESET_TEXT[presetId]) {
    parts.push(...PRESET_TEXT[presetId]);
  } else {
    // Custom scene: describe what's actually placed.
    const counts = new Map<number, number>();
    for (let i = 0; i < engine.mat.length; i++) {
      const m = engine.mat[i];
      if (m !== 0) counts.set(m, (counts.get(m) ?? 0) + 1);
    }
    const nSrc = engine.sources.length;
    if (nSrc === 0) {
      parts.push(
        "No wave source placed yet. Pick the Wave Source tool and click on the canvas to start emitting.",
      );
    } else if (nSrc === 1) {
      parts.push("A single source emits circular wavefronts that expand at the speed of light in each medium.");
    } else {
      parts.push(
        `${nSrc} sources are emitting simultaneously. Their waves overlap and interfere: bright regions are constructive interference, dark regions are destructive interference.`,
      );
    }
    const has = (id: number) => (counts.get(id) ?? 0) > 0;
    if (has(1))
      parts.push(
        "Metal reflects the wave almost completely — conductors force the electric field to zero at their surface, so energy cannot penetrate.",
      );
    if (has(2) || has(3) || has(5))
      parts.push(
        "Dielectric regions slow the wave down (v = c/√ε), so wavefronts compress and bend as they cross material boundaries — this is refraction.",
      );
    if (has(4))
      parts.push("Water both slows the wave and absorbs energy, so it gradually heats up under illumination.");
    if (has(6))
      parts.push(
        "The absorber converts wave energy into heat instead of reflecting it — switch to Heat view to watch the hotspot grow.",
      );
    if (parts.length === 1 && nSrc > 0)
      parts.push("Try placing materials in the wave's path, or load a preset from the top bar.");
  }

  parts.push(VIEW_TEXT[mode]);
  return parts;
}
