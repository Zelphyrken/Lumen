import { isZero, type Exact } from "../arithmetic/exact";
import {
  vsub,
  cross,
  normalize,
  vector,
  dot,
  matvec,
  zeroVector,
  type Vec3,
  type Matrix,
} from "../linear-algebra/operations";
import { MathError } from "../validation/errors";
export function cameraBasis(eye: Vec3, target: Vec3, up: Vec3) {
  const forward = vsub(target, eye);
  if (zeroVector(forward))
    throw new MathError(
      "INVALID_CAMERA",
      "Posisi learning camera sama dengan target. Pindahkan kamera atau target agar arah pandang dapat dibentuk.",
    );
  const right = cross(forward, up);
  if (zeroVector(right))
    throw new MathError(
      "PARALLEL_UP_VECTOR",
      "Reference up sejajar dengan arah pandang atau bernilai nol. Pilih arah up lain, misalnya (0,0,1).",
    );
  const trueUp = cross(right, forward);
  const f = normalize(forward),
    r = normalize(right),
    u = normalize(trueUp);
  const matrix: Matrix = Object.freeze([r, u, f]);
  return Object.freeze({
    forward,
    right,
    trueUp,
    f,
    r,
    u,
    matrix,
    orthogonal: [dot(right, trueUp), dot(right, forward), dot(trueUp, forward)].every(isZero),
  });
}
export function worldToCamera(point: Vec3, eye: Vec3, matrix: Matrix): Vec3 {
  return matvec(matrix, vsub(point, eye));
}
export function projection(
  point: Vec3,
  mode: "orthographic" | "perspective",
  plane: "XY" | "XZ" | "YZ",
  distance: Exact,
): readonly Exact[] {
  if (mode === "orthographic")
    return plane === "XY"
      ? vector(point).slice(0, 2)
      : plane === "XZ"
        ? [point[0], point[2]]
        : point.slice(1);
  return perspective(point, distance);
}
import { divide, multiply, sign } from "../arithmetic/exact";
export function perspective(point: Vec3, distance: Exact): readonly [Exact, Exact] {
  if (sign(distance) <= 0)
    throw new MathError("INVALID_INPUT", "Jarak bidang proyeksi d harus positif.");
  if (isZero(point[2]))
    throw new MathError(
      "DIVISION_BY_ZERO",
      "Kedalaman kamera z_c = 0. Proyeksi perspektif tidak terdefinisi pada bidang pusat kamera.",
    );
  return [
    divide(multiply(distance, point[0]), point[2]),
    divide(multiply(distance, point[1]), point[2]),
  ];
}
