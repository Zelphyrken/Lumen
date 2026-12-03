import { builtin, type Mesh, type VecInput } from "./geometry/meshes";
import type { Transform } from "./transformations/transforms";
export type ModuleId = "M01" | "M02" | "M03" | "M04" | "M05" | "M06";
export interface Project {
  schemaVersion: 1;
  name: string;
  objects: Mesh[];
  transforms: Transform[];
  points: [VecInput, VecInput, VecInput];
  vectorOperation: "displacement" | "addition" | "scalar";
  scalar: string;
  camera: { eye: VecInput; target: VecInput; up: VecInput };
  light: { kind: "directional" | "point"; value: VecInput };
  projection: {
    kind: "orthographic" | "perspective";
    plane: "XY" | "XZ" | "YZ";
    distance: string;
    space: "world" | "camera";
  };
  activeModule: ModuleId;
}
export function newProject(): Project {
  return {
    schemaVersion: 1,
    name: "Tanpa judul",
    objects: [builtin("cube", "object-1")],
    transforms: [],
    points: [
      ["1", "1", "0"],
      ["4", "5", "0"],
      ["0", "2", "0"],
    ],
    vectorOperation: "displacement",
    scalar: "2",
    camera: { eye: ["0", "0", "5"], target: ["0", "0", "0"], up: ["0", "1", "0"] },
    light: { kind: "directional", value: ["0", "0", "1"] },
    projection: { kind: "orthographic", plane: "XY", distance: "2", space: "world" },
    activeModule: "M01",
  };
}
