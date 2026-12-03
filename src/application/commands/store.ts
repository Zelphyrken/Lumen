import { create } from "zustand";
import { newProject, type Project, type ModuleId } from "../../domain/project";
import { compose } from "../../domain/transformations/transforms";
import type { Selection } from "../orchestration/calculate";
import { validateProject } from "../../infrastructure/persistence/project";
export type RenderMode = "solid" | "wireframe" | "transparent" | "mathematical";
export interface Preferences {
  grid: boolean;
  axes: boolean;
  labels: boolean;
  vertices: boolean;
  edges: boolean;
  original: boolean;
  vectors: boolean;
  camera: boolean;
  projection: boolean;
  gridXY: boolean;
  gridYZ: boolean;
  normal: boolean;
  unit: boolean;
  basis: boolean;
  light: boolean;
  components: boolean;
  vertexLabels: boolean;
  reducedMotion: boolean;
  orbit: number;
  pan: number;
  zoom: number;
  smooth: boolean;
  quality: "low" | "standard" | "high";
  leftWidth: number;
  rightWidth: number;
  calculationHeight: number;
}
const defaults: Preferences = {
  grid: true,
  axes: true,
  labels: true,
  vertices: false,
  edges: false,
  original: true,
  vectors: true,
  camera: true,
  projection: true,
  gridXY: false,
  gridYZ: false,
  normal: true,
  unit: true,
  basis: true,
  light: true,
  components: true,
  vertexLabels: false,
  reducedMotion: false,
  orbit: 1,
  pan: 1,
  zoom: 1,
  smooth: true,
  quality: "standard",
  leftWidth: 220,
  rightWidth: 320,
  calculationHeight: 280,
};
function preferences(): Preferences {
  if (typeof window === "undefined") return defaults;
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem("lumen.preferences") ?? "{}");
    if (!raw || typeof raw !== "object") return defaults;
    const result = { ...defaults };
    for (const key of Object.keys(defaults) as (keyof Preferences)[]) {
      const v = (raw as Record<string, unknown>)[key];
      if (typeof v === typeof defaults[key] && (typeof v !== "number" || Number.isFinite(v)))
        Object.assign(result, { [key]: v });
    }
    if (!["low", "standard", "high"].includes(result.quality)) result.quality = "standard";
    result.leftWidth = Math.min(400, Math.max(180, result.leftWidth));
    result.rightWidth = Math.min(480, Math.max(260, result.rightWidth));
    result.calculationHeight = Math.min(600, Math.max(160, result.calculationHeight));
    for (const key of ["orbit", "pan", "zoom"] as const)
      result[key] = Math.max(0.2, Math.min(2, result[key]));
    return result;
  } catch {
    return defaults;
  }
}
interface State {
  project: Project;
  revision: number;
  inputEpoch: number;
  selection: Selection;
  history: Project[];
  future: Project[];
  saved: string;
  path: string | null;
  workspace: "Explore" | "Learn" | "Analysis";
  mode: RenderMode;
  selectionMode: "object" | "vertex" | "edge" | "face";
  preferences: Preferences;
  notice: string;
  step: number;
  playing: boolean;
  speed: number;
  showAll: boolean;
  draftErrors: Record<string, string>;
  commit: (edit: (project: Project) => Project) => void;
  replace: (project: Project, path: string | null) => void;
  module: (id: ModuleId) => void;
  select: (selection: Selection) => void;
  undo: () => void;
  redo: () => void;
  markSaved: (snapshot: Project, path: string | null) => void;
  prefer: (patch: Partial<Preferences>) => void;
  seek: (step: number) => void;
  notify: (notice: string) => void;
}
const initial = newProject();
export const useStore = create<State>((set, get) => ({
  project: initial,
  revision: 0,
  inputEpoch: 0,
  selection: null,
  history: [],
  future: [],
  saved: JSON.stringify(initial),
  path: null,
  workspace: "Learn",
  mode: "solid",
  selectionMode: "object",
  preferences: preferences(),
  notice: "",
  step: 0,
  playing: false,
  speed: 1,
  showAll: false,
  draftErrors: {},
  commit: (edit) => {
    const state = get(),
      next = edit(state.project);
    validateProject(next);
    compose(next.transforms);
    set({
      project: next,
      history: [...state.history.slice(-99), state.project],
      future: [],
      revision: state.revision + 1,
      step: 0,
      playing: false,
    });
  },
  replace: (project, path) => {
    validateProject(project);
    compose(project.transforms);
    set((s) => ({
      project,
      path,
      saved: JSON.stringify(project),
      selection: null,
      history: [],
      future: [],
      revision: s.revision + 1,
      inputEpoch: s.inputEpoch + 1,
      step: 0,
      playing: false,
      notice: "Project siap digunakan.",
    }));
  },
  module: (id) =>
    set((s) => ({
      project: { ...s.project, activeModule: id },
      revision: s.revision + 1,
      step: 0,
      playing: false,
      showAll: false,
    })),
  select: (selection) =>
    set((s) => ({ selection, revision: s.revision + 1, step: 0, playing: false })),
  undo: () => {
    const s = get(),
      previous = s.history[s.history.length - 1];
    if (previous)
      set({
        project: previous,
        inputEpoch: s.inputEpoch + 1,
        history: s.history.slice(0, -1),
        future: [s.project, ...s.future],
        revision: s.revision + 1,
        selection: null,
        playing: false,
        step: 0,
      });
  },
  redo: () => {
    const s = get(),
      next = s.future[0];
    if (next)
      set({
        project: next,
        inputEpoch: s.inputEpoch + 1,
        history: [...s.history, s.project],
        future: s.future.slice(1),
        revision: s.revision + 1,
        selection: null,
        playing: false,
        step: 0,
      });
  },
  markSaved: (snapshot, path) =>
    set({ saved: JSON.stringify(snapshot), path, notice: "Project berhasil disimpan." }),
  prefer: (patch) => {
    const next = { ...get().preferences, ...patch };
    set({ preferences: next });
    try {
      window.localStorage.setItem("lumen.preferences", JSON.stringify(next));
    } catch {
      set({
        notice: "Preferensi hanya tersimpan untuk sesi ini; penyimpanan lokal tidak tersedia.",
      });
    }
  },
  seek: (step) => set({ step: Math.max(0, step), playing: false }),
  notify: (notice) => set({ notice }),
}));
export const dirty = () => {
  const s = useStore.getState();
  return JSON.stringify(s.project) !== s.saved;
};
