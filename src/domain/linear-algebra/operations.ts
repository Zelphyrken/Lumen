import {
  add,
  subtract,
  multiply,
  divide,
  sqrt,
  isZero,
  integer,
  latex,
  ZERO,
  ONE,
  type Exact,
} from "../arithmetic/exact";
import { MathError } from "../validation/errors";
export type Vec3 = readonly [Exact, Exact, Exact];
export type Matrix = readonly (readonly Exact[])[];
export const origin: Vec3 = Object.freeze([ZERO, ZERO, ZERO]);
export function vector(values: readonly Exact[]): Vec3 {
  if (values.length !== 3)
    throw new MathError("INVALID_DIMENSION", "Vektor ruang harus memiliki tepat tiga komponen.");
  return Object.freeze([...values]) as unknown as Vec3;
}
export const vadd = (a: Vec3, b: Vec3): Vec3 => vector(a.map((v, i) => add(v, b[i])));
export const vsub = (a: Vec3, b: Vec3): Vec3 => vector(a.map((v, i) => subtract(v, b[i])));
export const scale = (a: Vec3, k: Exact): Vec3 => vector(a.map((v) => multiply(v, k)));
export function dot(a: readonly Exact[], b: readonly Exact[]): Exact {
  if (a.length !== b.length || a.length === 0)
    throw new MathError("INVALID_DIMENSION", "Dimensi kedua vektor harus sama dan tidak kosong.");
  return add(...a.map((v, i) => multiply(v, b[i])));
}
export const cross = (a: Vec3, b: Vec3): Vec3 =>
  vector([
    subtract(multiply(a[1], b[2]), multiply(a[2], b[1])),
    subtract(multiply(a[2], b[0]), multiply(a[0], b[2])),
    subtract(multiply(a[0], b[1]), multiply(a[1], b[0])),
  ]);
export const norm = (a: Vec3) => sqrt(dot(a, a));
export const zeroVector = (a: Vec3) => a.every(isZero);
export function normalize(a: Vec3): Vec3 {
  if (zeroVector(a))
    throw new MathError(
      "ZERO_VECTOR",
      "Vektor nol tidak dapat dinormalisasi karena panjangnya nol. Gunakan minimal satu komponen bukan nol.",
    );
  const length = norm(a);
  return vector(a.map((v) => divide(v, length)));
}
export function matrix(rows: Matrix): Matrix {
  if (!rows.length || !rows[0].length || rows.some((row) => row.length !== rows[0].length))
    throw new MathError(
      "INVALID_MATRIX",
      "Matriks harus memiliki baris dan kolom berukuran konsisten.",
    );
  return Object.freeze(rows.map((row) => Object.freeze([...row])));
}
export const identity = (): Matrix =>
  matrix([
    [ONE, ZERO, ZERO],
    [ZERO, ONE, ZERO],
    [ZERO, ZERO, ONE],
  ]);
export const transpose = (a: Matrix): Matrix => matrix(a[0].map((_, i) => a.map((row) => row[i])));
export function matmul(a: Matrix, b: Matrix): Matrix {
  matrix(a);
  matrix(b);
  if (a[0].length !== b.length)
    throw new MathError(
      "INVALID_DIMENSION",
      "Jumlah kolom matriks pertama harus sama dengan jumlah baris matriks kedua.",
    );
  const columns = transpose(b);
  return matrix(a.map((row) => columns.map((column) => dot(row, column))));
}
export function matvec(a: Matrix, x: Vec3): Vec3 {
  if (a.length !== 3 || a.some((row) => row.length !== 3))
    throw new MathError("INVALID_DIMENSION", "Transformasi ruang memerlukan matriks 3 × 3.");
  return vector(a.map((row) => dot(row, x)));
}
export function determinant(a: Matrix): Exact {
  if (a.length !== 3 || a.some((row) => row.length !== 3))
    throw new MathError("INVALID_DIMENSION", "Determinan internal memerlukan matriks 3 × 3.");
  return dot(a[0], cross(vector(a[1]), vector(a[2])));
}
export const centroid = (points: readonly [Vec3, Vec3, Vec3]): Vec3 =>
  scale(vadd(vadd(points[0], points[1]), points[2]), divide(ONE, integer(3)));
export const vlatex = (v: readonly Exact[]) =>
  `\\begin{bmatrix}${v.map(latex).join("\\\\")}\\end{bmatrix}`;
export const tupleLatex = (v: readonly Exact[]) => `\\left(${v.map(latex).join(",\\,")}\\right)`;
export const mlatex = (a: Matrix) =>
  `\\begin{bmatrix}${a.map((row) => row.map(latex).join("&")).join("\\\\")}\\end{bmatrix}`;
