import { useEffect, useRef } from "react";
import type { FieldEngine } from "../sim/engine";
import { DETECTOR_COLORS } from "../sim/renderer";

interface Props {
  engine: FieldEngine;
  sceneVersion: number;
  onSceneChange: () => void;
}

/** Live oscilloscope-style traces for each detector probe. */
export function DetectorPanel({ engine, sceneVersion, onSceneChange }: Props) {
  const canvasRefs = useRef(new Map<number, HTMLCanvasElement>());

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      for (const d of engine.detectors) {
        const canvas = canvasRefs.current.get(d.id);
        if (!canvas) continue;
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        const W = canvas.width;
        const H = canvas.height;
        ctx.clearRect(0, 0, W, H);

        // midline
        ctx.strokeStyle = "rgba(148,163,184,0.15)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, H / 2);
        ctx.lineTo(W, H / 2);
        ctx.stroke();

        const n = d.samples.length;
        const idx = engine.detectors.indexOf(d);
        const color = DETECTOR_COLORS[idx % DETECTOR_COLORS.length];
        const peakAmp = Math.max(0.15, Math.sqrt(d.peak));
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.shadowColor = color;
        ctx.shadowBlur = 4;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const v = d.samples[(d.cursor + i) % n];
          const x = (i / (n - 1)) * W;
          const y = H / 2 - (v / peakAmp) * (H / 2 - 4);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engine, sceneVersion]);

  const detectors = engine.detectors;

  return (
    <div className="card">
      <h3>
        <span className="dot" style={{ background: "#4ade80" }} /> Detector Probes
        <span style={{ marginLeft: "auto", color: "var(--text-faint)", fontWeight: 400 }}>
          {detectors.length}
        </span>
      </h3>
      {detectors.length === 0 && (
        <div className="hint">
          No probes placed. Select <b>Detector Probe</b> on the left and click anywhere on the
          canvas to record the field at that point.
        </div>
      )}
      {detectors.map((d, i) => {
        const current = d.samples[(d.cursor + d.samples.length - 1) % d.samples.length];
        const avg = d.count > 0 ? d.sum / d.count : 0;
        return (
          <div className="detector-item" key={d.id}>
            <div className="detector-head">
              <span
                className="detector-name"
                style={{ color: DETECTOR_COLORS[i % DETECTOR_COLORS.length] }}
              >
                D{i + 1} · ({d.x}, {d.y})
              </span>
              <button
                className="detector-close"
                title="Remove probe"
                onClick={() => {
                  engine.removeDetector(d.id);
                  onSceneChange();
                }}
              >
                ✕
              </button>
            </div>
            <canvas
              width={272}
              height={54}
              className="detector-canvas"
              ref={(el) => {
                if (el) canvasRefs.current.set(d.id, el);
                else canvasRefs.current.delete(d.id);
              }}
            />
            <div className="detector-stats">
              <span>
                now <b>{(current * current).toFixed(3)}</b>
              </span>
              <span>
                peak <b>{d.peak.toFixed(3)}</b>
              </span>
              <span>
                avg <b>{avg.toFixed(3)}</b>
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
