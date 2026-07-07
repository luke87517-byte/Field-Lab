import type { Quality, SimParams, SimStats } from "../sim/types";

interface Props {
  stats: SimStats | null;
  params: SimParams;
  quality: Quality;
  onQuality: (q: Quality) => void;
}

export function StatsBar({ stats, params, quality, onQuality }: Props) {
  return (
    <footer className="statsbar">
      <span className="stat">
        t<b>{stats ? stats.step.toLocaleString() : "—"}</b>
      </span>
      <span className="stat">
        λ<b>{(0.5 / params.frequency).toFixed(1)} cells</b>
      </span>
      <span className="stat">
        energy<b>{stats ? stats.energy.toFixed(1) : "—"}</b>
      </span>
      <span className="stat">
        max|E|<b>{stats ? stats.maxField.toFixed(2) : "—"}</b>
      </span>
      <span className="stat">
        heat peak<b>{stats ? stats.heatPeak.toFixed(2) : "—"}</b>
      </span>
      <span className="stat">
        fps<b>{stats ? stats.fps.toFixed(0) : "—"}</b>
      </span>
      <span className="stat">
        quality
        <select
          className="quality"
          style={{ marginLeft: 6 }}
          value={quality}
          onChange={(e) => onQuality(e.target.value as Quality)}
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </span>
      <span className="disclaimer">
        FieldLab is an educational and experimental simulator. It is not a replacement for
        professional engineering validation.
      </span>
    </footer>
  );
}
