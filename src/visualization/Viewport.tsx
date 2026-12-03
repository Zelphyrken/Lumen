import { useEffect, useRef, useState, useImperativeHandle, forwardRef } from "react";
import { Popover } from "radix-ui";
import {
  MousePointer2,
  Dot,
  Triangle,
  Minus,
  Layers,
  Focus,
  Maximize2,
  Camera,
  Home,
} from "lucide-react";
import { useStore } from "../application/commands/store";
import { useReducedMotion } from "../application/preferences/useReducedMotion";
import type { LessonResult } from "../domain/calculation/trace";
import { IconButton } from "../ui/controls";
import { ViewportEngine, type ViewPreset } from "./ViewportEngine";
import s from "../ui/Workbench.module.css";
export interface ViewportHandle {
  view: (preset: ViewPreset) => void;
  toggleProjection: () => void;
  png: (overlays: boolean, scale: number, transparent: boolean) => HTMLCanvasElement | null;
}
export const Viewport = forwardRef<
  ViewportHandle,
  { result: LessonResult; symbol: string | null; onMaximize: () => void }
>(function Viewport({ result, symbol, onMaximize }, ref) {
  const host = useRef<HTMLDivElement>(null),
    labels = useRef<HTMLDivElement>(null),
    gizmo = useRef<HTMLDivElement>(null),
    engine = useRef<ViewportEngine | null>(null),
    [error, setError] = useState("");
  const project = useStore((t) => t.project),
    selection = useStore((t) => t.selection),
    selectionMode = useStore((t) => t.selectionMode),
    mode = useStore((t) => t.mode),
    preferences = useStore((t) => t.preferences),
    step = useStore((t) => t.step),
    playing = useStore((t) => t.playing),
    workspace = useStore((t) => t.workspace),
    [orthographic, setOrthographic] = useState(false),
    [preset, setPreset] = useState("Navigation");
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    try {
      engine.current = new ViewportEngine(
        host.current!,
        labels.current!,
        gizmo.current!,
        (selection) => useStore.getState().select(selection),
        (notice) => useStore.getState().notify(notice),
        (orthographic, label) => {
          setOrthographic(orthographic);
          setPreset(label);
        },
      );
    } catch {
      setError(
        "WebGL 2 tidak tersedia. Aktifkan akselerasi GPU atau perbarui driver. Semua perhitungan tetap dapat dipelajari melalui inspector.",
      );
    }
    return () => {
      engine.current?.dispose();
      engine.current = null;
    };
  }, []);
  useEffect(() => {
    engine.current?.update({
      project,
      result,
      selection,
      selectionMode,
      preferences: { ...preferences, reducedMotion },
      mode,
      step,
      guided: workspace === "Learn",
      symbol,
    });
  }, [
    project,
    result,
    selection,
    selectionMode,
    preferences,
    mode,
    step,
    workspace,
    symbol,
    reducedMotion,
  ]);
  useEffect(() => {
    engine.current?.setProjection(orthographic);
  }, [orthographic]);
  useEffect(() => {
    engine.current?.setPlayback(playing);
  }, [playing]);
  const view = (value: ViewPreset) => {
    engine.current?.view(value);
    setPreset(value);
    if (engine.current) setOrthographic(engine.current.orthographic);
  };
  useImperativeHandle(ref, () => ({
    view,
    toggleProjection: () => engine.current?.toggleNavigationProjection(),
    png: (overlays, scale, transparent) =>
      engine.current?.exportCanvas(overlays, scale, transparent) ?? null,
  }));
  return (
    <section className={s.viewport} aria-label="Viewport dan navigasi">
      <div className={s.viewportToolbar}>
        <div role="group" aria-label="Mode seleksi" style={{ display: "flex" }}>
          {(
            [
              { kind: "object", label: "Pilih objek", icon: <MousePointer2 /> },
              { kind: "vertex", label: "Pilih vertex", icon: <Dot /> },
              { kind: "edge", label: "Pilih edge", icon: <Minus /> },
              { kind: "face", label: "Pilih face", icon: <Triangle /> },
            ] as const
          ).map((item) => (
            <IconButton
              key={item.kind}
              label={item.label}
              aria-pressed={selectionMode === item.kind}
              onClick={() => useStore.setState({ selectionMode: item.kind })}
            >
              {item.icon}
            </IconButton>
          ))}
        </div>
        <div className={s.divider} />
        <select
          aria-label="Preset kamera navigasi"
          value=""
          onChange={(e) => view(e.target.value as ViewPreset)}
        >
          <option value="" disabled>
            Tampilan
          </option>
          {(["Front", "Back", "Right", "Left", "Top", "Bottom", "Isometric"] as ViewPreset[]).map(
            (v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ),
          )}
        </select>
        <button
          aria-pressed={orthographic}
          onClick={() => {
            engine.current?.toggleNavigationProjection();
          }}
          title="Ganti proyeksi kamera navigasi"
          style={{ fontSize: 11 }}
        >
          {orthographic ? "Ortografis" : "Perspektif"}
        </button>
        <div className={s.spacer} />
        <select
          aria-label="Mode render"
          value={mode}
          onChange={(e) => useStore.setState({ mode: e.target.value as typeof mode })}
        >
          <option value="solid">Solid</option>
          <option value="wireframe">Wireframe</option>
          <option value="transparent">X-Ray</option>
          <option value="mathematical">Mathematical Lighting</option>
        </select>
        <Popover.Root>
          <Popover.Trigger asChild>
            <IconButton label="Pengaturan overlay">
              <Layers />
            </IconButton>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content className={s.popover} sideOffset={8} align="end">
              <h3>Overlay scene</h3>
              {(
                [
                  ["grid", "Grid XZ"],
                  ["gridXY", "Grid XY"],
                  ["gridYZ", "Grid YZ"],
                  ["axes", "Sumbu dan arah negatif"],
                  ["labels", "Label koordinat dan vektor"],
                  ["vertices", "Vertex"],
                  ["vertexLabels", "Label vertex objek"],
                  ["edges", "Edge objek"],
                  ["original", "Objek awal / ghost"],
                  ["vectors", "Vektor matematika"],
                  ["normal", "Normal permukaan"],
                  ["unit", "Vektor satuan"],
                  ["basis", "Basis kamera"],
                  ["light", "Arah cahaya"],
                  ["components", "Dekomposisi komponen"],
                  ["camera", "Learning camera / frustum"],
                  ["projection", "Bidang dan garis proyeksi"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className={s.checkbox}>
                  <input
                    type="checkbox"
                    checked={preferences[key]}
                    onChange={(e) => useStore.getState().prefer({ [key]: e.target.checked })}
                  />
                  {label}
                </label>
              ))}
              <p className={s.hint}>
                Label disembunyikan jika tertutup atau bertumpuk. Koordinat tetap tersedia di
                inspector.
              </p>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <IconButton label="Frame selected (F)" onClick={() => view("Frame")}>
          <Focus />
        </IconButton>
        <IconButton label="Reset kamera (Home)" onClick={() => view("Reset")}>
          <Home />
        </IconButton>
        <IconButton label="Lihat melalui Learning Camera" onClick={() => view("Learning")}>
          <Camera />
        </IconButton>
        <IconButton label="Maksimalkan viewport" onClick={onMaximize}>
          <Maximize2 />
        </IconButton>
      </div>
      <div className={s.viewportBody}>
        <div ref={host} className={s.canvas} />
        <div ref={labels} className={s.labels} aria-hidden="true" />
        <div className={s.viewCaption}>
          <span>
            {preset} · {orthographic ? "Orthographic" : "Perspective"}
          </span>
          <span>
            {mode === "transparent"
              ? "X-Ray · objek transparan"
              : mode === "mathematical"
                ? "Diffuse dari engine · normal sesuai winding"
                : "World · Y-up"}
          </span>
          {project.activeModule === "M02" &&
            project.transforms.length > 0 &&
            workspace === "Learn" &&
            step < result.steps.length - 2 && (
              <span>Geometri awal · hasil ditampilkan pada langkah akhir</span>
            )}
        </div>
        <div className={s.gizmo} ref={gizmo} role="group" aria-label="Orientation gizmo">
          {(
            [
              ["X", "Right"],
              ["-X", "Left"],
              ["Y", "Top"],
              ["-Y", "Bottom"],
              ["Z", "Front"],
              ["-Z", "Back"],
            ] as const
          ).map(([axis, preset]) => (
            <button
              key={axis}
              data-axis={axis}
              title={`${axis} · ${preset}`}
              aria-label={`Tampilan ${preset}`}
              onClick={() => view(preset)}
            >
              {axis}
            </button>
          ))}
        </div>
        <div className={s.viewLegend}>
          <span style={{ color: "var(--color-x)" }}>
            <i />X
          </span>
          <span style={{ color: "var(--color-y)" }}>
            <i />Y
          </span>
          <span style={{ color: "var(--color-z)" }}>
            <i />Z
          </span>
          <span>O = (0, 0, 0)</span>
          {project.transforms.length > 0 && (
            <span>Awal: abu-abu · hasil: biru · animasi: transisi visual</span>
          )}
        </div>
        {error && (
          <div className={s.gpuError} role="alert">
            <h2>Viewport tidak tersedia</h2>
            <p>{error}</p>
            <button className={s.secondary} onClick={() => location.reload()}>
              Muat ulang
            </button>
          </div>
        )}
      </div>
    </section>
  );
});
