import type { MaterialDef, ToolKey } from "../sim/types";

interface Props {
  tool: ToolKey;
  onTool: (t: ToolKey) => void;
  materials: MaterialDef[];
}

const PLACE_TOOLS: { key: ToolKey; name: string; icon: string; desc: string }[] = [
  { key: "source", name: "Wave Source", icon: "◉", desc: "Click to place an emitter" },
  { key: "detector", name: "Detector Probe", icon: "◎", desc: "Click to place a probe" },
  { key: "erase", name: "Air / Erase", icon: "⌫", desc: "Paint back to empty air" },
];

export function ToolPanel({ tool, onTool, materials }: Props) {
  const paintables = materials.filter((m) => m.key !== "air");
  return (
    <aside className="sidebar-left">
      <div>
        <div className="section-label">Place</div>
        <div className="tool-list">
          {PLACE_TOOLS.map((t) => (
            <button
              key={t.key}
              className={`tool-btn${tool === t.key ? " active" : ""}`}
              onClick={() => onTool(t.key)}
              title={t.desc}
            >
              <span className="tool-icon" style={{ color: "#22d3ee" }}>
                {t.icon}
              </span>
              {t.name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="section-label">Materials</div>
        <div className="tool-list">
          {paintables.map((m) => (
            <button
              key={m.key}
              className={`tool-btn${tool === m.key ? " active" : ""}`}
              onClick={() => onTool(m.key)}
              title={m.blurb}
            >
              <span
                className="tool-swatch"
                style={{ background: `rgb(${m.tint[0]},${m.tint[1]},${m.tint[2]})` }}
              />
              {m.name}
            </button>
          ))}
        </div>
      </div>

      <div className="hint">
        <b>Sources & probes:</b> click the canvas.
        <br />
        <b>Materials:</b> click-drag to paint. Brush size is in the panel on the right.
      </div>
    </aside>
  );
}
