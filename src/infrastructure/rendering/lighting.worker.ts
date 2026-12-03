import type { Project } from "../../domain/project";
import { compose, applyAffine } from "../../domain/transformations/transforms";
import { faceData, lighting } from "../../domain/lighting/lighting";
import { vsub, type Vec3 } from "../../domain/linear-algebra/operations";
import { sourceVector } from "../../application/orchestration/calculate";
import { approximate } from "../../domain/arithmetic/exact";
import { messageOf } from "../../domain/validation/errors";
self.onmessage = (event: MessageEvent<Project>) => {
  try {
    const project = event.data,
      affine = compose(project.transforms),
      light = sourceVector(project.light.value),
      outputs: { id: string; values: Float32Array }[] = [];
    const meshes = project.objects.filter((mesh) => mesh.visible && mesh.faces.length > 2000),
      total = meshes.reduce((n, mesh) => n + mesh.faces.length, 0);
    let completed = 0;
    for (const mesh of meshes) {
      const points = mesh.vertices.map((point) => applyAffine(affine, sourceVector(point))),
        values = new Float32Array(mesh.faces.length);
      mesh.faces.forEach((face, index) => {
        try {
          const data = faceData(
              face.map((i) => points[i]) as unknown as readonly [Vec3, Vec3, Vec3],
            ),
            direction = project.light.kind === "point" ? vsub(light, data.center) : light;
          values[index] = approximate(lighting(data.normal, direction).intensity);
        } catch {
          values[index] = -1;
        }
        completed++;
        if (completed % 1000 === 0) self.postMessage({ kind: "progress", completed, total });
      });
      outputs.push({ id: mesh.id, values });
    }
    self.postMessage({ kind: "result", outputs });
  } catch (error) {
    self.postMessage({ kind: "error", message: messageOf(error) });
  }
};
