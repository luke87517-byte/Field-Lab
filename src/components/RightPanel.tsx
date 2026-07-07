import { useMemo } from "react";
import type { FieldEngine } from "../sim/engine";
import { explain } from "../sim/explanations";
import type { MaterialKey, SimParams, ToolKey, ViewMode } from "../sim/types";
import { DetectorPanel } from "./DetectorPanel";

interface Props {
  engine: FieldEngine;
  params: SimParams;
  onParams: (p: SimParams) => void;
  viewMode: ViewMode;
  onViewMode: (m: ViewMode) => void;
  tool: ToolKey;
  presetId: string | null;
  sceneVersion: number;
  onSceneChange: () => void;
}

const VIEW_MODES: { key: ViewMode; label: string }[] = [
  { key: "field", label: "Field" },
  { key: "intensity", label: "Intensity" },
  { key: "heat", label: "Heat" },
  { key: "material", label: "Materials" },
  { key: "detector", label: "Probes" },
];

function Slider({
  label,
  value,
  min,
  max,
  step,
  fmt,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  fmt: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="slider-row">
      <div className="slider-head">
        <label>{label}</label>
        <span className="val">{fmt(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
}

const EDITABLE_MATERIALS: MaterialKey[] = [
  "dielectric",
  "glass",
  "water",
  "silicon",
  "absorber",
];

export function RightPanel(p: Props) {
  const { engine, params, onParams } = p;
  const set = (patch: Partial<SimParams>) => onParams({ ...params, ...patch });

  // The material whose properties are shown: the selected material tool, or
  // the default dielectric when a non-material tool is active.
  const editKey: MaterialKey = EDITABLE_MATERIALS.includes(p.tool as MaterialKey)
    ? (p.tool as MaterialKey)
    : "dielectric";
  const editMat = engine.materialByKey(editKey);

  const paragraphs = useMemo(
    () => explain(engine, p.presetId, p.viewMode),
    // sceneVersion forces re-evaluation when the scene is edited.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [engine, p.presetId, p.viewMode, p.sceneVersion],
  );

  return (
    <aside className="sidebar-right">
      <div className="card">
        <h3>
          <span className="dot" /> View Mode
        </h3>
        <div className="seg">
          {VIEW_MODES.map((m) => (
            <button
              key={m.key}
              className={p.viewMode === m.key ? "active" : ""}
              onClick={() => p.onViewMode(m.key)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>
          <span className="dot" /> Wave Parameters
        </h3>
        <Slider
          label="Source frequency"
          value={params.frequency}
          min={0.012}
          max={0.06}
          step={0.001}
          fmt={(v) => `λ ≈ ${(0.5 / v).toFixed(0)} cells`}
          onChange={(v) => set({ frequency: v })}
        />
        <Slider
          label="Source amplitude"
          value={params.amplitude}
          min={0.2}
          max={2}
          step={0.05}
          fmt={(v) => v.toFixed(2)}
          onChange={(v) => set({ amplitude: v })}
        />
        <Slider
          label="Simulation speed"
          value={params.speed}
          min={1}
          max={6}
          step={1}
          fmt={(v) => `${v} step/frame`
          }
          onChange={(v) => set({ speed: v })}
        />
        <Slider
          label="Boundary damping"
          value={params.damping}
          min={0}
          max={1}
          step={0.05}
          fmt={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => set({ damping: v })}
        />
        <Slider
          label="Heat cooling rate"
          value={params.cooling}
          min={0}
          max={1}
          step={0.05}
          fmt={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => set({ cooling: v })}
        />
        <Slider
          label="Brush size"
          value={params.brushRadius}
          min={1}
          max={12}
          step={1}
          fmt={(v) => `${v} cells`}
          onChange={(v) => set({ brushRadius: v })}
        />
      </div>

      <div className="card">
        <h3>
          <span className="dot" style={{ background: `rgb(${editMat.tint.join(",")})` }} />{" "}
          {editMat.name} Properties
        </h3>
        <Slider
          label="Permittivity εᵣ"
          value={editMat.eps}
          min={1}
          max={16}
          step={0.1}
          fmt={(v) => v.toFixed(1)}
          onChange={(v) => {
            engine.setMaterialProps(editKey, v, editMat.sigma);
            p.onSceneChange();
          }}
        />
        <Slider
          label="Conductivity σ (loss)"
          value={editMat.sigma}
          min={0}
          max={0.6}
          step={0.005}
          fmt={(v) => v.toFixed(3)}
          onChange={(v) => {
            engine.setMaterialProps(editKey, editMat.eps, v);
            p.onSceneChange();
          }}
        />
        <div className="hint" style={{ marginTop: 8 }}>
          {editMat.blurb} Changes apply live to every {editMat.name.toLowerCase()} region in the
          scene.
        </div>
      </div>

      <DetectorPanel engine={engine} sceneVersion={p.sceneVersion} onSceneChange={p.onSceneChange} />

      <div className="card explain">
        <h3>
          <span className="dot" style={{ background: "#a78bfa" }} /> What's Happening?
        </h3>
        {paragraphs.map((t, i) => (
          <p key={i}>{t}</p>
        ))}
      </div>
    </aside>
  );
}
