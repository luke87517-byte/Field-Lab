import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import type { FieldEngine } from "../sim/engine";
import { drawOverlays, renderToImage } from "../sim/renderer";
import type { SimStats } from "../sim/types";
import { MATERIAL_BY_KEY } from "../sim/materials";
import type { UIRef } from "../App";

export interface SimCanvasHandle {
  exportPNG: () => void;
}

interface Props {
  engine: FieldEngine;
  ui: React.MutableRefObject<UIRef>;
  onStats: (s: SimStats) => void;
  /** Called when the user edits the scene by hand (leaves preset mode). */
  onSceneChange: () => void;
}

const PIXEL_SCALE = 4; // internal canvas pixels per grid cell

export const SimCanvas = forwardRef<SimCanvasHandle, Props>(function SimCanvas(
  { engine, ui, onStats, onSceneChange },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const painting = useRef<{ lastX: number; lastY: number } | null>(null);

  useImperativeHandle(ref, () => ({
    exportPNG: () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `fieldlab-${Date.now()}.png`;
      a.click();
    },
  }));

  // Fit the canvas inside its container while preserving the grid aspect.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const container = containerRef.current!;
    canvas.width = engine.w * PIXEL_SCALE;
    canvas.height = engine.h * PIXEL_SCALE;
    const fit = () => {
      const cw = container.clientWidth - 8;
      const ch = container.clientHeight - 8;
      const s = Math.min(cw / engine.w, ch / engine.h);
      canvas.style.width = `${Math.floor(engine.w * s)}px`;
      canvas.style.height = `${Math.floor(engine.h * s)}px`;
    };
    fit();
    const obs = new ResizeObserver(fit);
    obs.observe(container);
    return () => obs.disconnect();
  }, [engine]);

  // Main animation loop.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const buffer = document.createElement("canvas");
    buffer.width = engine.w;
    buffer.height = engine.h;
    const bctx = buffer.getContext("2d")!;
    const image = bctx.createImageData(engine.w, engine.h);

    let raf = 0;
    let frames = 0;
    let fps = 60;
    let lastFpsTime = performance.now();

    const loop = () => {
      const { params, playing, viewMode } = ui.current;
      if (playing) {
        const steps = Math.max(1, Math.round(params.speed));
        for (let s = 0; s < steps; s++) engine.step(params);
      }

      renderToImage(engine, viewMode, image, params.amplitude);
      bctx.putImageData(image, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(buffer, 0, 0, canvas.width, canvas.height);
      drawOverlays(ctx, engine, PIXEL_SCALE, PIXEL_SCALE, viewMode);

      frames++;
      const now = performance.now();
      if (now - lastFpsTime > 500) {
        fps = (frames * 1000) / (now - lastFpsTime);
        frames = 0;
        lastFpsTime = now;
        onStats({
          step: engine.time,
          energy: engine.energy,
          maxField: engine.maxField,
          heatPeak: engine.heatPeak,
          fps,
          wavelengthCells: 0.5 / ui.current.params.frequency,
          sources: engine.sources.length,
          detectors: engine.detectors.length,
        });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [engine, ui, onStats]);

  const cellFromEvent = (e: React.PointerEvent): { x: number; y: number } => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * engine.w,
      y: ((e.clientY - rect.top) / rect.height) * engine.h,
    };
  };

  const applyTool = (x: number, y: number, drag: boolean) => {
    const { tool, params } = ui.current;
    if (tool === "source") {
      if (!drag) {
        engine.addSource(x, y);
        onSceneChange();
      }
    } else if (tool === "detector") {
      if (!drag) {
        engine.addDetector(x, y);
        onSceneChange();
      }
    } else if (tool === "erase") {
      engine.eraseAt(x, y, params.brushRadius);
      onSceneChange();
    } else {
      const mat = MATERIAL_BY_KEY[tool];
      if (!mat) return;
      const last = painting.current;
      if (drag && last) {
        engine.paintLine(last.lastX, last.lastY, x, y, params.brushRadius, mat.id);
      } else {
        engine.paint(x, y, params.brushRadius, mat.id);
      }
      onSceneChange();
    }
    painting.current = { lastX: x, lastY: y };
  };

  return (
    <div
      ref={containerRef}
      style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}
    >
      <canvas
        ref={canvasRef}
        className="sim-canvas"
        onPointerDown={(e) => {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // synthetic events have no active pointer to capture
          }
          painting.current = null;
          const { x, y } = cellFromEvent(e);
          applyTool(x, y, false);
        }}
        onPointerMove={(e) => {
          if (!painting.current) return;
          const { tool } = ui.current;
          if (tool === "source" || tool === "detector") return;
          const { x, y } = cellFromEvent(e);
          applyTool(x, y, true);
        }}
        onPointerUp={(e) => {
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            // no capture to release for synthetic events
          }
          painting.current = null;
        }}
      />
    </div>
  );
});
