import { useEffect, useMemo, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Box,
  Undo2,
  Redo2,
  Save,
  Settings,
  PanelLeft,
  PanelRight,
  PanelBottom,
  Check,
  File,
  Upload,
  X,
  BookOpen,
  Expand,
} from "lucide-react";
import { useStore, dirty } from "../../application/commands/store";
import { useReducedMotion } from "../../application/preferences/useReducedMotion";
import { calculate } from "../../application/orchestration/calculate";
import { newProject } from "../../domain/project";
import { messageOf } from "../../domain/validation/errors";
import {
  loadProject,
  saveProject,
  openFile,
  exportPNG,
  exportText,
} from "../../infrastructure/platform/files";
import { importModel } from "../../infrastructure/import/import-model";
import { Viewport, type ViewportHandle } from "../../visualization/Viewport";
import { Outliner } from "../../features/scene-outliner/Outliner";
import { Properties } from "../../features/properties/Properties";
import {
  CalculationInspector,
  calculationMarkdown,
} from "../../features/calculation-inspector/CalculationInspector";
import { IconButton, Menu, Modal, Splitter } from "../../ui/controls";
import s from "../../ui/Workbench.module.css";
export function Workspace() {
  const project = useStore((t) => t.project),
    revision = useStore((t) => t.revision),
    selection = useStore((t) => t.selection),
    preferences = useStore((t) => t.preferences),
    workspace = useStore((t) => t.workspace),
    saved = useStore((t) => t.saved),
    path = useStore((t) => t.path),
    inputEpoch = useStore((t) => t.inputEpoch),
    stepIndex = useStore((t) => t.step),
    history = useStore((t) => t.history),
    future = useStore((t) => t.future),
    notice = useStore((t) => t.notice),
    draftErrors = useStore((t) => t.draftErrors);
  const result = useMemo(
      () => calculate(project, revision, selection),
      [project, revision, selection],
    ),
    viewport = useRef<ViewportHandle>(null);
  const [left, setLeft] = useState(() => innerWidth > 800),
    [right, setRight] = useState(() => innerWidth > 1100),
    [bottom, setBottom] = useState(true),
    [expanded, setExpanded] = useState(false),
    [maximized, setMaximized] = useState(false),
    [settings, setSettings] = useState(false),
    [help, setHelp] = useState(false),
    [exportDialog, setExportDialog] = useState(false),
    [pending, setPending] = useState<(() => void) | null>(null),
    [busy, setBusy] = useState(false),
    [symbol, setSymbol] = useState<string | null>(null),
    [pngOptions, setPNGOptions] = useState({ overlays: true, scale: 1, transparent: false });
  const unsaved = !path || JSON.stringify(project) !== saved;
  const reducedMotion = useReducedMotion();
  const toggleCalculation = () => {
    setExpanded(false);
    setBottom((value) => !value);
  };
  const protect = (action: () => void) => {
    if (dirty() || Object.keys(useStore.getState().draftErrors).length) setPending(() => action);
    else action();
  };
  async function run<T>(action: () => Promise<T>): Promise<T | undefined> {
    if (busy) return;
    setBusy(true);
    try {
      return await action();
    } catch (error) {
      useStore.getState().notify(messageOf(error));
    } finally {
      setBusy(false);
    }
  }
  const save = (as = false) =>
    run(async () => {
      const state = useStore.getState();
      if (Object.keys(state.draftErrors).length)
        throw new Error("Terapkan atau batalkan draft input sebelum menyimpan.");
      const snapshot = state.project,
        path = await saveProject(snapshot, state.path, as);
      if (path) {
        state.markSaved(snapshot, path);
        return true;
      }
      return false;
    });
  const open = () =>
    protect(() => {
      void run(async () => {
        const file = await loadProject();
        if (file) useStore.getState().replace(file.project, file.path);
      });
    });
  const create = () => protect(() => useStore.getState().replace(newProject(), null));
  const importOBJ = () => {
    void run(async () => {
      const file = await openFile("obj");
      if (!file) return;
      useStore.getState().notify("Memvalidasi dan mentriangulasi model…");
      const mesh = await importModel(file.content, file.name, crypto.randomUUID());
      useStore.getState().commit((p) => ({ ...p, objects: [...p.objects, mesh] }));
      useStore.getState().select({ kind: "object", objectId: mesh.id, index: 0 });
      useStore.getState().notify(`${mesh.name} diimpor. Koordinat sumber dipertahankan.`);
      requestAnimationFrame(() => viewport.current?.view("Frame"));
    });
  };
  function resetLayout() {
    setLeft(innerWidth > 800);
    setRight(innerWidth > 1100);
    setBottom(true);
    setExpanded(false);
    setMaximized(false);
    useStore.getState().prefer({
      leftWidth: 220,
      rightWidth: 320,
      calculationHeight: innerHeight < 800 ? 240 : 280,
    });
  }
  useEffect(() => {
    document.documentElement.dataset.reducedMotion = String(reducedMotion);
  }, [reducedMotion]);
  useEffect(() => {
    const resize = () => {
      if (innerWidth < 1100) setRight(false);
      if (innerWidth < 760) setLeft(false);
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  useEffect(() => {
    setSymbol(null);
  }, [project.activeModule]);
  useEffect(() => {
    const onUnload = (event: BeforeUnloadEvent) => {
      if (dirty() || Object.keys(useStore.getState().draftErrors).length) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);
  useEffect(() => {
    if (!isTauri()) return;
    let release: (() => void) | undefined,
      cancelled = false;
    void getCurrentWindow()
      .onCloseRequested((event) => {
        if (dirty() || Object.keys(useStore.getState().draftErrors).length) {
          event.preventDefault();
          setPending(() => () => {
            void getCurrentWindow().destroy();
          });
        }
      })
      .then((unlisten) => {
        if (cancelled) unlisten();
        else release = unlisten;
      });
    return () => {
      cancelled = true;
      release?.();
    };
  }, []);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (
        (event.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable=true],[role=dialog]",
        )
      )
        return;
      const state = useStore.getState(),
        ctrl = event.ctrlKey || event.metaKey;
      if (ctrl && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void save(event.shiftKey);
      } else if (ctrl && event.key.toLowerCase() === "z") {
        event.preventDefault();
        event.shiftKey ? state.redo() : state.undo();
      } else if (ctrl && event.key.toLowerCase() === "y") {
        event.preventDefault();
        state.redo();
      } else if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        viewport.current?.view("Frame");
      } else if (event.key === "Home") {
        event.preventDefault();
        viewport.current?.view("Reset");
      } else if (event.code === "Numpad1") {
        event.preventDefault();
        viewport.current?.view(ctrl ? "Back" : "Front");
      } else if (event.code === "Numpad3") {
        event.preventDefault();
        viewport.current?.view(ctrl ? "Left" : "Right");
      } else if (event.code === "Numpad7") {
        event.preventDefault();
        viewport.current?.view(ctrl ? "Bottom" : "Top");
      } else if (event.code === "Numpad5") {
        event.preventDefault();
        viewport.current?.toggleProjection();
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });
  const vertexCount = project.objects.reduce((n, o) => n + o.vertices.length, 0),
    faceCount = project.objects.reduce((n, o) => n + o.faces.length, 0);
  return (
    <div className={s.app}>
      <header className={s.titlebar}>
        <div className={s.brand}>
          <Box />
          Lumen
        </div>
        <span className={s.projectName}>
          {project.name}
          {unsaved ? " · Belum disimpan" : ""}
        </span>
        <span className={s.version}>Aljabar Linier · 0.1.0</span>
      </header>
      <div className={s.menubar}>
        <Menu
          label="File"
          items={[
            { label: "Project baru", action: create },
            { label: "Buka project…", action: open },
            null,
            { label: "Simpan", action: () => void save(), shortcut: "Ctrl S", disabled: busy },
            {
              label: "Simpan sebagai…",
              action: () => void save(true),
              shortcut: "Ctrl Shift S",
              disabled: busy,
            },
            null,
            { label: "Impor OBJ…", action: importOBJ, disabled: busy },
            { label: "Ekspor viewport PNG…", action: () => setExportDialog(true) },
            {
              label: "Ekspor perhitungan Markdown",
              action: () =>
                void run(async () => {
                  await exportText(calculationMarkdown(result), `${result.module}-perhitungan.md`);
                }),
            },
          ]}
        />
        <Menu
          label="Edit"
          items={[
            {
              label: "Undo",
              action: () => useStore.getState().undo(),
              shortcut: "Ctrl Z",
              disabled: !history.length,
            },
            {
              label: "Redo",
              action: () => useStore.getState().redo(),
              shortcut: "Ctrl Shift Z",
              disabled: !future.length,
            },
          ]}
        />
        <Menu
          label="View"
          items={[
            { label: "Scene outliner", action: () => setLeft(!left) },
            { label: "Properti", action: () => setRight(!right) },
            { label: "Calculation Inspector", action: toggleCalculation },
            null,
            {
              label: "Frame selected",
              action: () => viewport.current?.view("Frame"),
              shortcut: "F",
            },
            {
              label: "Reset kamera",
              action: () => viewport.current?.view("Reset"),
              shortcut: "Home",
            },
            { label: "Reset layout", action: resetLayout },
          ]}
        />
        <button onClick={() => setHelp(true)}>Bantuan</button>
      </div>
      <div className={s.toolbar}>
        <div className={s.tabs} role="group" aria-label="Workspace">
          {(["Explore", "Learn", "Analysis"] as const).map((value) => (
            <button
              key={value}
              aria-pressed={workspace === value}
              onClick={() => {
                useStore.setState({ workspace: value, playing: false });
                setBottom(true);
              }}
            >
              {value}
            </button>
          ))}
        </div>
        <div className={s.divider} />
        <IconButton
          label="Undo (Ctrl Z)"
          className={s.historyAction}
          disabled={!history.length}
          onClick={() => useStore.getState().undo()}
        >
          <Undo2 />
        </IconButton>
        <IconButton
          label="Redo (Ctrl Shift Z)"
          className={s.historyAction}
          disabled={!future.length}
          onClick={() => useStore.getState().redo()}
        >
          <Redo2 />
        </IconButton>
        <div className={s.spacer} />
        <IconButton
          label="Tampilkan scene"
          aria-pressed={left}
          onClick={() => {
            setLeft(!left);
            setMaximized(false);
          }}
        >
          <PanelLeft />
        </IconButton>
        <IconButton
          label="Tampilkan perhitungan"
          aria-pressed={bottom}
          onClick={() => {
            toggleCalculation();
            setMaximized(false);
          }}
        >
          <PanelBottom />
        </IconButton>
        <IconButton
          label="Tampilkan properti"
          aria-pressed={right}
          onClick={() => {
            setRight(!right);
            setMaximized(false);
          }}
        >
          <PanelRight />
        </IconButton>
        {maximized && (
          <IconButton label="Kembalikan workspace" onClick={() => setMaximized(false)}>
            <Expand />
          </IconButton>
        )}
        <div className={s.divider} />
        <button onClick={() => void save()} disabled={busy}>
          <Save />
          <span className={s.toolbarLabel}>{busy ? "Memproses…" : "Simpan"}</span>
        </button>
        <IconButton label="Pengaturan aplikasi" onClick={() => setSettings(true)}>
          <Settings />
        </IconButton>
      </div>
      {notice && (
        <div className={s.notice} role="status">
          <span>{notice}</span>
          <IconButton label="Tutup notifikasi" onClick={() => useStore.getState().notify("")}>
            <X />
          </IconButton>
        </div>
      )}
      <main className={s.workspace} style={expanded ? { display: "none" } : undefined}>
        {left && !maximized && (
          <>
            <Outliner onCollapse={() => setLeft(false)} onImport={importOBJ} />
            <Splitter
              orientation="vertical"
              label="Lebar scene"
              value={preferences.leftWidth}
              min={180}
              max={360}
              onChange={(leftWidth) => useStore.getState().prefer({ leftWidth })}
            />
          </>
        )}
        <Viewport
          ref={viewport}
          result={result}
          symbol={symbol}
          onMaximize={() => {
            setMaximized(!maximized);
            setExpanded(false);
          }}
        />
        {right && !maximized && (
          <>
            <Splitter
              orientation="vertical"
              label="Lebar properti"
              value={-preferences.rightWidth}
              min={-440}
              max={-260}
              onChange={(value) => useStore.getState().prefer({ rightWidth: -value })}
            />
            <Properties
              key={inputEpoch}
              onCollapse={() => setRight(false)}
              activeOperands={result.steps[stepIndex]?.operands ?? []}
              symbol={symbol}
              onSymbol={setSymbol}
              projectionOutput={Array.isArray(result.output) ? result.output : null}
            />
          </>
        )}
      </main>
      {bottom && !maximized && (
        <>
          <Splitter
            orientation="horizontal"
            label="Tinggi perhitungan"
            value={preferences.calculationHeight}
            min={160}
            max={Math.max(200, innerHeight - 440)}
            onChange={(calculationHeight) => useStore.getState().prefer({ calculationHeight })}
          />
          <CalculationInspector
            result={result}
            expanded={expanded}
            onExpand={() => setExpanded(!expanded)}
            onCollapse={() => {
              setBottom(false);
              setExpanded(false);
            }}
            symbol={symbol}
            onSymbol={setSymbol}
          />
        </>
      )}
      <footer className={s.statusbar}>
        <div className={s.statusGroup}>
          <span>
            {vertexCount} vertex · {faceCount} face
          </span>
          <span>{selection ? `${selection.kind} ${selection.index + 1}` : "Titik latihan"}</span>
          <span className={result.validity.kind === "valid" ? s.valid : s.invalid}>
            {result.validity.kind === "valid" ? <Check /> : <File />}{" "}
            {Object.keys(draftErrors).length
              ? "Draft belum diterapkan"
              : result.validity.kind === "valid"
                ? "Perhitungan valid"
                : "Kondisi tidak terdefinisi"}
          </span>
        </div>
        <div className={s.statusGroup}>
          <span>Exact · BigInt</span>
          <span>{unsaved ? "Belum disimpan" : "Tersimpan"}</span>
        </div>
      </footer>
      <Modal
        open={settings}
        onOpenChange={setSettings}
        title="Pengaturan aplikasi"
        description="Sesuaikan navigasi dan tampilan. Preferensi disimpan pada perangkat ini."
      >
        {(
          [
            ["orbit", "Sensitivitas orbit"],
            ["pan", "Sensitivitas pan"],
            ["zoom", "Sensitivitas zoom"],
          ] as const
        ).map(([key, label]) => (
          <div className={s.propertyRow} key={key}>
            <label htmlFor={`setting-${key}`}>{label}</label>
            <input
              id={`setting-${key}`}
              aria-label={label}
              type="range"
              min="0.2"
              max="2"
              step="0.1"
              value={preferences[key]}
              onChange={(e) => useStore.getState().prefer({ [key]: Number(e.target.value) })}
            />
          </div>
        ))}
        <label className={s.checkbox}>
          <input
            type="checkbox"
            checked={preferences.smooth}
            onChange={(e) => useStore.getState().prefer({ smooth: e.target.checked })}
          />
          Gerakan kamera halus
        </label>
        <label className={s.checkbox}>
          <input
            type="checkbox"
            checked={preferences.reducedMotion}
            onChange={(e) => useStore.getState().prefer({ reducedMotion: e.target.checked })}
          />
          Kurangi gerakan animasi
        </label>
        <div className={s.propertyRow}>
          <label htmlFor="quality">Kualitas viewport</label>
          <select
            id="quality"
            value={preferences.quality}
            onChange={(e) =>
              useStore.getState().prefer({ quality: e.target.value as typeof preferences.quality })
            }
          >
            <option value="low">Low · DPR 1</option>
            <option value="standard">Standard · DPR 1.5</option>
            <option value="high">High · DPR 2</option>
          </select>
        </div>
        <div className={s.dialogFooter}>
          <button className={s.secondary} onClick={resetLayout}>
            Reset layout
          </button>
          <button className={s.primary} onClick={() => setSettings(false)}>
            Selesai
          </button>
        </div>
      </Modal>
      <Modal
        open={help}
        onOpenChange={setHelp}
        title="Menggunakan Lumen"
        description="Enam modul berbagi scene yang sama. Pergantian modul mempertahankan input Anda."
      >
        <p>
          <BookOpen size={16} /> Pilih modul, lalu Terapkan contoh kelas di panel Properti. Gunakan
          Langkah berikutnya atau Putar untuk menelusuri perhitungan.
        </p>
        <p>
          Input menerima bilangan bulat dan pecahan: -3, 1/2. Tekan Enter untuk menerapkan, Esc
          untuk membatalkan draft.
        </p>
        <p>
          Orbit: drag tombol tengah atau Alt + drag kiri. Pan: Shift + drag tengah atau Alt + drag
          kanan. Zoom: scroll. F: frame selected. Home: reset kamera.
        </p>
        <p>
          Explore menampilkan hasil langsung. Learn menampilkan proses terpandu. Analysis
          menyediakan pemeriksaan hasil. Pilih face untuk normal dan vertex untuk transformasi
          titik.
        </p>
        <div className={s.dialogFooter}>
          <button className={s.primary} onClick={() => setHelp(false)}>
            Mengerti
          </button>
        </div>
      </Modal>
      <Modal
        open={Boolean(pending)}
        onOpenChange={(value) => {
          if (!value) setPending(null);
        }}
        title="Perubahan belum disimpan"
        description="Simpan project terlebih dahulu jika ingin mempertahankan perubahan ini."
      >
        <div className={s.dialogFooter}>
          <button className={s.secondary} onClick={() => setPending(null)}>
            Batal
          </button>
          <button
            onClick={() => {
              const action = pending;
              setPending(null);
              action?.();
            }}
          >
            Lanjut tanpa menyimpan
          </button>
          <button
            className={s.primary}
            onClick={() => {
              void save().then((success) => {
                if (success && !dirty() && !Object.keys(useStore.getState().draftErrors).length) {
                  const action = pending;
                  setPending(null);
                  action?.();
                }
              });
            }}
          >
            Simpan
          </button>
        </div>
      </Modal>
      <Modal
        open={exportDialog}
        onOpenChange={setExportDialog}
        title="Ekspor viewport PNG"
        description="Simpan tampilan saat ini sebagai gambar lokal."
      >
        <label className={s.checkbox}>
          <input
            type="checkbox"
            checked={pngOptions.overlays}
            onChange={(e) => setPNGOptions({ ...pngOptions, overlays: e.target.checked })}
          />
          Sertakan overlay dan label
        </label>
        <label className={s.checkbox}>
          <input
            type="checkbox"
            checked={pngOptions.transparent}
            onChange={(e) => setPNGOptions({ ...pngOptions, transparent: e.target.checked })}
          />
          Latar transparan
        </label>
        <div className={s.propertyRow}>
          <label htmlFor="png-scale">Resolusi</label>
          <select
            id="png-scale"
            value={pngOptions.scale}
            onChange={(e) => setPNGOptions({ ...pngOptions, scale: Number(e.target.value) })}
          >
            <option value="1">Ukuran saat ini</option>
            <option value="2">2× ukuran saat ini</option>
          </select>
        </div>
        <div className={s.dialogFooter}>
          <button onClick={() => setExportDialog(false)}>Batal</button>
          <button
            className={s.primary}
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const canvas = viewport.current?.png(
                  pngOptions.overlays,
                  pngOptions.scale,
                  pngOptions.transparent,
                );
                if (!canvas) throw new Error("Viewport tidak tersedia untuk ekspor.");
                await exportPNG(canvas);
                setExportDialog(false);
              })
            }
          >
            <Upload />
            Ekspor PNG
          </button>
        </div>
      </Modal>
    </div>
  );
}
