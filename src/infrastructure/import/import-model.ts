import { parseOBJ } from "./obj";
import type { Mesh } from "../../domain/geometry/meshes";
export function importModel(text: string, name: string, id: string): Promise<Mesh> {
  if (typeof Worker === "undefined") return Promise.resolve(parseOBJ(text, name, id));
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./import.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (
      event: MessageEvent<{ kind: "result"; mesh: Mesh } | { kind: "error"; message: string }>,
    ) => {
      worker.terminate();
      if (event.data.kind === "result") resolve(event.data.mesh);
      else reject(new Error(event.data.message));
    };
    worker.onerror = () => {
      worker.terminate();
      reject(
        new Error(
          "Worker impor gagal. Project aktif tetap dipertahankan; coba model yang lebih kecil.",
        ),
      );
    };
    worker.postMessage({ text, name, id });
  });
}
