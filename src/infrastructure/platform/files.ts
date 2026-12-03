import { isTauri, invoke } from "@tauri-apps/api/core";
import type { Project } from "../../domain/project";
import { serializeProject, deserializeProject } from "../persistence/project";
export interface FileContent {
  content: string;
  path: string;
  name: string;
}
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function browserOpen(accept: string): Promise<FileContent | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.addEventListener("cancel", () => resolve(null), { once: true });
    input.addEventListener(
      "change",
      async () => {
        try {
          const file = input.files?.[0];
          if (!file) {
            resolve(null);
            return;
          }
          if (file.size > 20 * 1024 * 1024) throw new Error("Ukuran file maksimum 20 MiB.");
          resolve({ content: await file.text(), path: file.name, name: file.name });
        } catch (error) {
          reject(error);
        }
      },
      { once: true },
    );
    input.click();
  });
}
export async function openFile(kind: "project" | "obj"): Promise<FileContent | null> {
  return isTauri()
    ? invoke("open_document", { kind })
    : browserOpen(kind === "project" ? ".lumen,application/json" : ".obj");
}
export async function saveProject(
  project: Project,
  path: string | null,
  saveAs = false,
): Promise<string | null> {
  const content = serializeProject(project);
  if (isTauri()) return invoke("save_document", { content, path, forceDialog: saveAs });
  download(new Blob([content], { type: "application/json" }), `${project.name}.lumen`);
  return project.name + ".lumen";
}
export async function loadProject(): Promise<{ project: Project; path: string } | null> {
  const file = await openFile("project");
  return file ? { project: deserializeProject(file.content), path: file.path } : null;
}
export async function exportText(content: string, name: string) {
  if (isTauri()) await invoke("save_export", { content, name, encoded: false });
  else download(new Blob([content], { type: "text/plain;charset=utf-8" }), name);
}
export async function exportPNG(canvas: HTMLCanvasElement) {
  const content = canvas.toDataURL("image/png").split(",")[1];
  if (isTauri())
    await invoke("save_export", { content, name: "lumen-viewport.png", encoded: true });
  else {
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export PNG gagal."))), "image/png"),
    );
    download(blob, "lumen-viewport.png");
  }
}
