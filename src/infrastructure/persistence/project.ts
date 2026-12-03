import { parseRational, rational } from "../../domain/arithmetic/rational";
import { transformAffine } from "../../domain/transformations/transforms";
import { newProject, type Project } from "../../domain/project";
import { MathError } from "../../domain/validation/errors";
const fail = (): never => {
  throw new MathError(
    "INVALID_INPUT",
    "File project tidak sesuai schema Lumen v1. Project aktif tetap dipertahankan.",
  );
};
const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : fail();
const oneOf = (value: unknown, values: readonly string[]) =>
  typeof value === "string" && values.includes(value) ? value : fail();
const string = (value: unknown, max = 128) =>
  typeof value === "string" && value.length <= max ? value : fail();
function vec(value: unknown, limit = 100) {
  if (!Array.isArray(value) || value.length !== 3) fail();
  for (const item of value as unknown[]) parseRational(string(item, 96), limit);
}
export function validateProject(value: unknown): Project {
  const p = record(value);
  if (p.schemaVersion !== 1) fail();
  string(p.name);
  oneOf(p.activeModule, ["M01", "M02", "M03", "M04", "M05", "M06"]);
  if (!Array.isArray(p.points) || p.points.length !== 3) fail();
  for (const point of p.points as unknown[]) vec(point);
  oneOf(p.vectorOperation, ["displacement", "addition", "scalar"]);
  parseRational(string(p.scalar));
  const camera = record(p.camera);
  vec(camera.eye);
  vec(camera.target);
  vec(camera.up);
  const light = record(p.light);
  oneOf(light.kind, ["directional", "point"]);
  vec(light.value);
  const projection = record(p.projection);
  oneOf(projection.kind, ["orthographic", "perspective"]);
  oneOf(projection.space, ["world", "camera"]);
  oneOf(projection.plane, ["XY", "XZ", "YZ"]);
  parseRational(string(projection.distance));
  if (!Array.isArray(p.transforms) || p.transforms.length > 32) fail();
  const ids = new Set<string>();
  for (const value of p.transforms as unknown[]) {
    const t = record(value),
      id = string(t.id);
    if (ids.has(id)) fail();
    ids.add(id);
    string(t.label);
    if (typeof t.enabled !== "boolean") fail();
    oneOf(t.kind, ["matrix", "rotation", "translation", "scale", "reflection", "shear"]);
    if (t.kind === "matrix") {
      if (!Array.isArray(t.cells) || t.cells.length !== 3) fail();
      for (const row of t.cells as unknown[]) vec(row, 20);
    }
    if (t.kind === "rotation" || t.kind === "reflection") oneOf(t.axis, ["X", "Y", "Z"]);
    if (t.kind === "rotation" && (typeof t.angle !== "number" || !Number.isFinite(t.angle))) fail();
    if (t.kind === "translation" || t.kind === "scale")
      vec(t.values, t.kind === "scale" ? 10 : 100);
    if (t.kind === "shear") {
      oneOf(t.target, ["X", "Y", "Z"]);
      oneOf(t.reference, ["X", "Y", "Z"]);
      parseRational(string(t.factor), 10);
    }
    transformAffine(t as unknown as Project["transforms"][number]);
  }
  if (!Array.isArray(p.objects) || p.objects.length > 32) fail();
  let vertices = 0,
    faces = 0;
  ids.clear();
  for (const item of p.objects as unknown[]) {
    const mesh = record(item),
      id = string(mesh.id);
    if (ids.has(id)) fail();
    ids.add(id);
    string(mesh.name);
    oneOf(mesh.source, ["builtin", "obj"]);
    if (typeof mesh.visible !== "boolean") fail();
    if (!Array.isArray(mesh.vertices) || !Array.isArray(mesh.faces)) fail();
    const vv = mesh.vertices as unknown[],
      ff = mesh.faces as unknown[];
    vertices += vv.length;
    faces += ff.length;
    if (vertices > 100000 || faces > 100000) fail();
    for (const v of vv) {
      if (!Array.isArray(v) || v.length !== 3) fail();
      for (const token of v as unknown[]) {
        const text = string(token, 96);
        if (!/^-?\d+(?:\/[1-9]\d*)?$/.test(text)) fail();
        const [n, d = "1"] = text.split("/");
        rational(BigInt(n), BigInt(d));
      }
    }
    for (const face of ff)
      if (
        !Array.isArray(face) ||
        face.length !== 3 ||
        face.some((i) => typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= vv.length)
      )
        fail();
  }
  // Rebuild the top-level shape so unknown external fields never become authoritative.
  const defaults = newProject();
  return Object.fromEntries(Object.keys(defaults).map((k) => [k, p[k]])) as unknown as Project;
}
export function deserializeProject(text: string): Project {
  if (new TextEncoder().encode(text).length > 20 * 1024 * 1024)
    throw new MathError("COMPUTATION_LIMIT", "File project maksimum 20 MiB.");
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    fail();
  }
  return validateProject(value);
}
export const serializeProject = (project: Project) =>
  JSON.stringify(validateProject(project), null, 2);
