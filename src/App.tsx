import { useCallback, useMemo, useRef, useState } from "react";
import { FieldEngine, QUALITY_GRID } from "./sim/engine";
import { PRESET_BY_ID, PRESETS } from "./sim/presets";
import type { Quality, SimParams, SimStats, ToolKey, ViewMode } from "./sim/types";
import { TopBar } from "./components/TopBar";
import { ToolPanel } from "./components/ToolPanel";
import { SimCanvas, type SimCanvasHandle } from "./components/SimCanvas";
import { RightPanel } from "./components/RightPanel";
import { StatsBar } from "./components/StatsBar";

const DEFAULT_PARAMS: SimParams = {
  frequency: 0.028,
  amplitude: 1.0,
  speed: 3,
  damping: 0.5,
  cooling: 0.3,
  brushRadius: 4,
};

/** Mutable UI state read by the animation loop each frame (no stale closures). */
export interface UIRef {
  params: SimParams;
  playing: boolean;
  viewMode: ViewMode;
  tool: ToolKey;
}

export default function App() {
  const [quality, setQuality] = useState<Quality>("medium");
  const [engineKey, setEngineKey] = useState(0);
  const [tool, setTool] = useState<ToolKey>("source");
  const [viewMode, setViewMode] = useState<ViewMode>("field");
  const [playing, setPlaying] = useState(true);
  const [presetId, setPresetId] = useState<string | null>("metal-wall");
  const [params, setParams] = useState<SimParams>({ ...DEFAULT_PARAMS, ...PRESET_BY_ID["metal-wall"].params });
  const [stats, setStats] = useState<SimStats | null>(null);
  const [sceneVersion, setSceneVersion] = useState(0);

  const engine = useMemo(() => {
    const { w, h } = QUALITY_GRID[quality];
    const e = new FieldEngine(w, h);
    if (presetId && PRESET_BY_ID[presetId]) PRESET_BY_ID[presetId].build(e);
    return e;
    // Recreated only when quality changes or an explicit rebuild is requested.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality, engineKey]);

  const uiRef = useRef<UIRef>({ params, playing, viewMode, tool });
  uiRef.current = { params, playing, viewMode, tool };

  // Debug handle for the browser console (also used by automated checks).
  (window as unknown as Record<string, unknown>).fieldlab = { engine, ui: uiRef };

  const canvasRef = useRef<SimCanvasHandle>(null);

  const bumpScene = useCallback(() => setSceneVersion((v) => v + 1), []);

  const loadPreset = useCallback(
    (id: string) => {
      const preset = PRESET_BY_ID[id];
      if (!preset) return;
      engine.clearScene();
      preset.build(engine);
      setPresetId(id);
      setParams((p) => ({ ...p, ...preset.params }));
      setPlaying(true);
      bumpScene();
    },
    [engine, bumpScene],
  );

  const handleReset = useCallback(() => {
    engine.resetFields();
    bumpScene();
  }, [engine, bumpScene]);

  const handleClear = useCallback(() => {
    engine.clearScene();
    setPresetId(null);
    bumpScene();
  }, [engine, bumpScene]);

  const handleStep = useCallback(() => {
    setPlaying(false);
    engine.step(uiRef.current.params);
  }, [engine]);

  const handleScreenshot = useCallback(() => {
    canvasRef.current?.exportPNG();
  }, []);

  const handleSave = useCallback(() => {
    const json = engine.serialize(uiRef.current.params, presetId);
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `fieldlab-experiment-${engine.w}x${engine.h}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }, [engine, presetId]);

  const handleLoad = useCallback(
    (file: File) => {
      file.text().then((text) => {
        try {
          const data = JSON.parse(text);
          if (data.app !== "FieldLab") throw new Error("not a FieldLab file");
          if (!engine.loadScene(data)) {
            alert(
              `This experiment was saved at ${data.w}×${data.h}. Switch quality so the grid matches (current: ${engine.w}×${engine.h}), then load again.`,
            );
            return;
          }
          if (data.params) setParams((p) => ({ ...p, ...data.params }));
          setPresetId(data.preset ?? null);
          setPlaying(true);
          bumpScene();
        } catch {
          alert("Could not read that file — it doesn't look like a FieldLab experiment.");
        }
      });
    },
    [engine, bumpScene],
  );

  const handleQuality = useCallback((q: Quality) => {
    setQuality(q);
    setEngineKey((k) => k + 1); // rebuild engine + reapply preset at new resolution
  }, []);

  return (
    <div className="app">
      <TopBar
        presets={PRESETS}
        activePreset={presetId}
        playing={playing}
        onPreset={loadPreset}
        onPlayPause={() => setPlaying((p) => !p)}
        onStep={handleStep}
        onReset={handleReset}
        onClear={handleClear}
        onScreenshot={handleScreenshot}
        onSave={handleSave}
        onLoad={handleLoad}
      />
      <ToolPanel tool={tool} onTool={setTool} materials={engine.materials} />
      <div className="stage">
        <SimCanvas
          ref={canvasRef}
          engine={engine}
          ui={uiRef}
          onStats={setStats}
          onSceneChange={() => {
            setPresetId(null);
            bumpScene();
          }}
        />
        <div className="stage-badge">
          GRID {engine.w}×{engine.h} · FDTD-STYLE 2D WAVE SOLVER
        </div>
      </div>
      <RightPanel
        engine={engine}
        params={params}
        onParams={setParams}
        viewMode={viewMode}
        onViewMode={setViewMode}
        tool={tool}
        presetId={presetId}
        sceneVersion={sceneVersion}
        onSceneChange={bumpScene}
      />
      <StatsBar stats={stats} params={params} quality={quality} onQuality={handleQuality} />
    </div>
  );
}
