import { parseDecimalToken, rtext, rational } from "../../domain/arithmetic/rational";
import {
  fromRational,
  subtract,
  multiply,
  add,
  sign,
  isZero,
  ZERO,
  type Exact,
} from "../../domain/arithmetic/exact";
import {
  cross,
  vsub,
  zeroVector,
  dot,
  vector,
  type Vec3,
} from "../../domain/linear-algebra/operations";
import type { Mesh, VecInput } from "../../domain/geometry/meshes";
import { MathError } from "../../domain/validation/errors";
const invalid = (message: string): never => {
  throw new MathError("INVALID_INPUT", `OBJ: ${message}`);
};
const exact = (v: VecInput): Vec3 =>
  vector(
    v.map((t) => {
      const [n, d = "1"] = t.split("/");
      return fromRational(rational(BigInt(n), BigInt(d)));
    }),
  );
function triangulate(indices: number[], vertices: VecInput[]): [number, number, number][] {
  if (indices.length < 3 || indices.length > 256) invalid("Face harus memiliki 3–256 vertex.");
  if (new Set(indices).size !== indices.length) invalid("Face mempunyai vertex berulang.");
  const points = indices.map((i) => exact(vertices[i]));
  let normal: Vec3 | undefined;
  for (let i = 1; i < points.length - 1; i++) {
    const n = cross(vsub(points[i], points[0]), vsub(points[i + 1], points[0]));
    if (!zeroVector(n)) {
      normal = n;
      break;
    }
  }
  if (!normal) invalid("Polygon degeneratif: seluruh titik segaris.");
  if (points.some((p) => !isZero(dot(normal!, vsub(p, points[0])))))
    invalid("Polygon non-planar tidak didukung. Triangulasikan terlebih dahulu.");
  const removed = normal!.findIndex((v) => !isZero(v)),
    flat = points.map((p) => p.filter((_, i) => i !== removed));
  const turn = (a: number, b: number, c: number): Exact =>
    subtract(
      multiply(subtract(flat[b][0], flat[a][0]), subtract(flat[c][1], flat[a][1])),
      multiply(subtract(flat[b][1], flat[a][1]), subtract(flat[c][0], flat[a][0])),
    );
  const between = (a: Exact, b: Exact, c: Exact) =>
    sign(subtract(c, a)) * sign(subtract(c, b)) <= 0;
  const onSegment = (a: number, b: number, c: number) =>
    isZero(turn(a, b, c)) &&
    between(flat[a][0], flat[b][0], flat[c][0]) &&
    between(flat[a][1], flat[b][1], flat[c][1]);
  for (let i = 0; i < flat.length; i++)
    for (let j = i + 1; j < flat.length; j++) {
      const i2 = (i + 1) % flat.length,
        j2 = (j + 1) % flat.length;
      if (i === j || i2 === j || j2 === i) continue;
      const ab1 = sign(turn(i, i2, j)),
        ab2 = sign(turn(i, i2, j2)),
        cd1 = sign(turn(j, j2, i)),
        cd2 = sign(turn(j, j2, i2));
      if (
        (ab1 * ab2 < 0 && cd1 * cd2 < 0) ||
        onSegment(i, i2, j) ||
        onSegment(i, i2, j2) ||
        onSegment(j, j2, i) ||
        onSegment(j, j2, i2)
      )
        invalid("Polygon berpotongan dengan dirinya sendiri.");
    }
  let area: Exact = ZERO;
  for (let i = 0; i < flat.length; i++) {
    const next = (i + 1) % flat.length;
    area = add(
      area,
      subtract(multiply(flat[i][0], flat[next][1]), multiply(flat[next][0], flat[i][1])),
    );
  }
  const winding = sign(area);
  if (winding === 0) invalid("Luas polygon nol.");
  const pending = indices.map((_, i) => i),
    triangles: [number, number, number][] = [];
  while (pending.length > 3) {
    let found = false;
    for (let i = 0; i < pending.length; i++) {
      const a = pending[(i + pending.length - 1) % pending.length],
        b = pending[i],
        c = pending[(i + 1) % pending.length];
      if (sign(turn(a, b, c)) * winding <= 0) continue;
      if (
        pending.some(
          (p) =>
            p !== a &&
            p !== b &&
            p !== c &&
            sign(turn(a, b, p)) * winding >= 0 &&
            sign(turn(b, c, p)) * winding >= 0 &&
            sign(turn(c, a, p)) * winding >= 0,
        )
      )
        continue;
      triangles.push([indices[a], indices[b], indices[c]]);
      pending.splice(i, 1);
      found = true;
      break;
    }
    if (!found) invalid("Polygon tidak dapat ditriangulasi dengan aman; periksa vertex kolinear.");
  }
  triangles.push(pending.map((i) => indices[i]) as [number, number, number]);
  return triangles;
}
export function parseOBJ(text: string, name: string, id: string): Mesh {
  if (new TextEncoder().encode(text).length > 20 * 1024 * 1024)
    throw new MathError("COMPUTATION_LIMIT", "File OBJ maksimum 20 MiB.");
  const vertices: VecInput[] = [],
    faces: [number, number, number][] = [];
  const lines = text.split(/\r?\n/);
  for (let lineNumber = 0; lineNumber < lines.length; lineNumber++) {
    const tokens = lines[lineNumber].split("#")[0].trim().split(/\s+/),
      kind = tokens.shift();
    if (kind === "v") {
      if (tokens.length !== 3 && tokens.length !== 4)
        invalid(`Baris ${lineNumber + 1}: vertex memerlukan tiga komponen.`);
      if (tokens.length === 4 && tokens[3] !== "1")
        invalid("Koordinat homogen selain w=1 tidak didukung.");
      vertices.push(tokens.slice(0, 3).map((t) => rtext(parseDecimalToken(t))) as VecInput);
      if (vertices.length > 100000)
        throw new MathError("COMPUTATION_LIMIT", "OBJ maksimum 100.000 vertex.");
    } else if (kind === "f") {
      const indices = tokens.map((token) => {
        const raw = token.split("/")[0];
        if (!/^-?\d+$/.test(raw)) invalid(`Baris ${lineNumber + 1}: indeks tidak valid.`);
        const index = Number(raw),
          resolved = index > 0 ? index - 1 : vertices.length + index;
        if (
          index === 0 ||
          !Number.isSafeInteger(index) ||
          resolved < 0 ||
          resolved >= vertices.length
        )
          invalid(`Baris ${lineNumber + 1}: indeks di luar rentang.`);
        return resolved;
      });
      faces.push(...triangulate(indices, vertices));
      if (faces.length > 100000)
        throw new MathError(
          "COMPUTATION_LIMIT",
          "OBJ maksimum 100.000 segitiga setelah triangulasi.",
        );
    }
  }
  if (!vertices.length || !faces.length) invalid("Tidak ditemukan vertex dan face yang valid.");
  return { id, name: name.slice(0, 128), vertices, faces, source: "obj", visible: true };
}
