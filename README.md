# FieldLab — Electromagnetic Simulation Sandbox

FieldLab is an original, browser-based 2D electromagnetic wave playground. Place wave sources, metal walls, dielectrics, absorbers, and detector probes on a canvas, then watch waves propagate, reflect, refract, interfere, and deposit heat — live, at 60 fps.

It is built as an **educational and experimental** tool with a futuristic lab aesthetic. It is not affiliated with, and does not copy, any commercial simulation software.

> **Disclaimer:** FieldLab is an educational and experimental simulator. It is **not** a replacement for professional engineering validation.

## Running locally

```bash
cd fieldlab
npm install
npm run dev
```

The app runs on **http://localhost:3007** — the port is pinned with `vite --port 3007 --strictPort` (and in `vite.config.ts`), so it will never fall back onto 3000/3001/3002, which are reserved for other local projects. If 3007 is busy, Vite exits with an error instead of silently switching ports.

Tech stack: Vite + React 18 + TypeScript, HTML Canvas rendering, zero runtime dependencies beyond React. Simulation logic (`src/sim/`) is fully separated from UI components (`src/components/`).

## What the physics is (and isn't)

FieldLab implements a simplified **FDTD-style** solver:

- **FDTD (Finite-Difference Time-Domain)** is a public, textbook numerical method (Yee, 1966): space is divided into a grid, electric and magnetic field values are stored at staggered points, and both are advanced in small time steps using the curl relationships from Maxwell's equations. Waves emerge naturally — nothing tells the simulation "this is a wave"; it falls out of the update rules.
- FieldLab simulates the 2D **TM mode**: one electric component (Ez, out of the plane) and two magnetic components (Hx, Hy).
- Materials are characterized by **relative permittivity ε** (slows waves: v = c/√ε, causing refraction) and **conductivity σ** (dissipates energy as heat, using the standard semi-implicit loss coefficients).
- Metal is modeled as a **perfect electric conductor** (field pinned to zero → total reflection).
- The domain edge has a graded **absorbing sponge layer** so waves leave the grid instead of bouncing back, and the time step respects the **Courant stability condition** (S = 0.5), so the solver cannot numerically explode. A safety rescale acts as a final backstop.

Simplifications (deliberate — this is a visual sandbox, not an engineering tool):

- 2D only, single polarization, normalized units (no real volts/meters/GHz).
- Material values are tuned for visual clarity (e.g. water uses ε = 9, not 80, so waves remain visible inside it), and no frequency dispersion is modeled.
- The heat model is a simple accumulator: `heat += σ·E²` per step with exponential cooling. It is not a thermal solver.
- The sponge boundary is simpler than a research-grade PML, so faint edge reflections can exist.

## Presets

| Preset | What it demonstrates |
|---|---|
| **Wave Hits Metal Wall** | Total reflection from a conductor; standing waves in front of the wall; shadow behind it |
| **Double-Slit Interference** | Huygens' principle; constructive/destructive fringes; compare detectors at different angles |
| **Antenna Radiation** | A 3-element in-phase array forming a main lobe with nulls and side lobes (beamforming) |
| **Dielectric Lens** | Refraction: the thick lens center delays the wavefront, focusing energy to a focal spot |
| **Waveguide** | Two metal plates confining and channeling a wave instead of letting it spread |
| **Microwave Cavity** | A closed box trapping energy into standing-wave modes; the water load heats only at antinodes |
| **Absorber / Stealth Material** | Bare metal vs. absorber-coated metal: compare the reflected signal at the two detectors |
| **Photonic Crystal Toy Model** | A rod lattice that blocks some frequencies (band gap) and passes others — sweep the frequency slider |

## Features

- **Paint tools** — metal, dielectric, glass, water, silicon, absorber; brush-based, click-drag; eraser returns cells to air
- **Sources & probes** — click to place; multiple sources interfere; each probe shows a live oscilloscope trace with now/peak/average intensity readouts
- **View modes** — instantaneous field, time-averaged intensity, heat accumulation, material map, probe focus
- **Live material editing** — permittivity and conductivity sliders apply to all regions of that material in real time
- **"What's happening?" panel** — rule-based plain-English explanation of the current experiment and view
- **Transport** — play / pause / single-step / reset fields / clear scene
- **Quality selector** — Low (168×112), Medium (252×168), High (336×224) grid resolutions
- **Export** — PNG screenshot of the canvas, save/load full experiments as JSON

## Known limitations

- Point sources have a slight grid signature at the highest frequencies (cells per wavelength gets low).
- Loading a saved experiment requires the same quality/grid size it was saved at.
- The photonic-crystal band gap is a qualitative toy effect, not a computed band structure.
- Very heavy hand-painted scenes recompute material coefficients on every brush stroke (fast, but the grid is capped at High for that reason).

## Future upgrades

- WebGL/WebGPU compute for much larger grids
- TE polarization and dispersive (Drude/Lorentz) materials
- A true PML boundary
- Frequency-domain view (FFT of detector traces)
- Mini optimizer: auto-search material placements to maximize/minimize a detector reading
- Guided tutorial mode stepping through the presets
