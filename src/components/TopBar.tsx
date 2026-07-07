import { useRef } from "react";
import type { Preset } from "../sim/presets";

interface Props {
  presets: Preset[];
  activePreset: string | null;
  playing: boolean;
  onPreset: (id: string) => void;
  onPlayPause: () => void;
  onStep: () => void;
  onReset: () => void;
  onClear: () => void;
  onScreenshot: () => void;
  onSave: () => void;
  onLoad: (file: File) => void;
}

export function TopBar(p: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <header className="topbar">
      <div className="brand">
        <svg className="brand-mark" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="12" fill="#22d3ee" />
          <circle cx="50" cy="50" r="28" fill="none" stroke="#22d3ee" strokeWidth="4" opacity="0.65" />
          <circle cx="50" cy="50" r="44" fill="none" stroke="#a78bfa" strokeWidth="4" opacity="0.4" />
        </svg>
        <div>
          <div className="brand-name">FieldLab</div>
          <div className="brand-sub">EM Simulation Sandbox</div>
        </div>
      </div>

      <div className="preset-strip">
        {p.presets.map((pr) => (
          <button
            key={pr.id}
            className={`chip${p.activePreset === pr.id ? " active" : ""}`}
            onClick={() => p.onPreset(pr.id)}
          >
            {pr.name}
          </button>
        ))}
      </div>

      <div className="transport">
        <button className="btn primary" onClick={p.onPlayPause} title="Play / pause (space)">
          {p.playing ? "❚❚ Pause" : "▶ Run"}
        </button>
        <button className="btn" onClick={p.onStep} title="Advance one time step">
          ⇥ Step
        </button>
        <button className="btn" onClick={p.onReset} title="Zero the fields, keep the scene">
          ↺ Reset
        </button>
        <button className="btn danger" onClick={p.onClear} title="Wipe the whole scene">
          ✕ Clear
        </button>
        <button className="btn" onClick={p.onScreenshot} title="Export PNG screenshot">
          ⤓ PNG
        </button>
        <button className="btn" onClick={p.onSave} title="Save experiment as JSON">
          ⤓ JSON
        </button>
        <button className="btn" onClick={() => fileRef.current?.click()} title="Load experiment JSON">
          ⤒ Load
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) p.onLoad(f);
            e.target.value = "";
          }}
        />
      </div>
    </header>
  );
}
