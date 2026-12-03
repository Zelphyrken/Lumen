import {
  integer,
  fraction,
  sqrt,
  negate,
  scalar,
  ZERO,
  ONE,
  type Exact,
} from "../arithmetic/exact";
import {
  matrix,
  identity,
  matmul,
  matvec,
  vadd,
  origin,
  type Matrix,
  type Vec3,
} from "../linear-algebra/operations";
import { MathError } from "../validation/errors";
export type Axis = "X" | "Y" | "Z";
export type Transform = { id: string; label: string; enabled: boolean } & (
  | { kind: "matrix"; cells: string[][] }
  | { kind: "rotation"; axis: Axis; angle: number }
  | { kind: "scale"; values: [string, string, string] }
  | { kind: "reflection"; axis: Axis }
  | { kind: "shear"; target: Axis; reference: Axis; factor: string }
  | { kind: "translation"; values: [string, string, string] }
);
export interface Affine {
  readonly a: Matrix;
  readonly t: Vec3;
}
export function trigDegrees(degrees: number): { sin: Exact; cos: Exact } {
  if (!Number.isInteger(degrees))
    throw new MathError("OUTSIDE_SUPPORTED_DOMAIN", "Pilih sudut istimewa yang didukung.");
  const angle = ((degrees % 360) + 360) % 360,
    quadrant = Math.floor(angle / 90),
    base = angle % 90;
  const half = fraction(1, 2);
  const table: Record<number, readonly [Exact, Exact]> = {
    0: [ZERO, ONE],
    30: [half, half],
    45: [half, half],
    60: [half, half],
  };
  if (!(base in table))
    throw new MathError(
      "OUTSIDE_SUPPORTED_DOMAIN",
      "Sudut eksak yang didukung adalah kelipatan 30° atau 45°.",
    );
  let [sin, cos] = table[base];
  if (base === 30) cos = sqrt(fraction(3, 4));
  if (base === 45) sin = cos = sqrt(fraction(1, 2));
  if (base === 60) sin = sqrt(fraction(3, 4));
  if (quadrant === 1) return { sin: cos, cos: negate(sin) };
  if (quadrant === 2) return { sin: negate(sin), cos: negate(cos) };
  if (quadrant === 3) return { sin: negate(cos), cos: sin };
  return { sin, cos };
}
export function rotation(axis: Axis, angle: number): Matrix {
  const { sin: s, cos: c } = trigDegrees(angle);
  if (axis === "X")
    return matrix([
      [ONE, ZERO, ZERO],
      [ZERO, c, negate(s)],
      [ZERO, s, c],
    ]);
  if (axis === "Y")
    return matrix([
      [c, ZERO, s],
      [ZERO, ONE, ZERO],
      [negate(s), ZERO, c],
    ]);
  return matrix([
    [c, negate(s), ZERO],
    [s, c, ZERO],
    [ZERO, ZERO, ONE],
  ]);
}
export function transformAffine(transform: Transform): Affine {
  let a = identity(),
    t = origin;
  const index = (axis: Axis) => ["X", "Y", "Z"].indexOf(axis);
  switch (transform.kind) {
    case "matrix":
      a = matrix(transform.cells.map((row) => row.map((v) => scalar(v, 20))));
      if (a.length !== 3 || a[0].length !== 3)
        throw new MathError("INVALID_MATRIX", "Matriks custom harus 3 × 3.");
      break;
    case "rotation":
      a = rotation(transform.axis, transform.angle);
      break;
    case "translation":
      t = transform.values.map((v) => scalar(v, 100)) as unknown as Vec3;
      break;
    case "scale":
      a = matrix(
        transform.values.map((v, i) => [0, 1, 2].map((j) => (i === j ? scalar(v, 10) : ZERO))),
      );
      break;
    case "reflection":
      a = matrix(
        [0, 1, 2].map((i) =>
          [0, 1, 2].map((j) => (i === j ? integer(i === index(transform.axis) ? -1 : 1) : ZERO)),
        ),
      );
      break;
    case "shear": {
      if (transform.target === transform.reference)
        throw new MathError("INVALID_INPUT", "Sumbu tujuan dan referensi shear harus berbeda.");
      a = matrix(
        identity().map((row, i) =>
          row.map((v, j) =>
            i === index(transform.target) && j === index(transform.reference)
              ? scalar(transform.factor, 10)
              : v,
          ),
        ),
      );
      break;
    }
  }
  return Object.freeze({ a, t });
}
export const applyAffine = (transform: Affine, point: Vec3): Vec3 =>
  vadd(matvec(transform.a, point), transform.t);
export function compose(stack: readonly Transform[]): Affine {
  if (stack.length > 32)
    throw new MathError("COMPUTATION_LIMIT", "Maksimum 32 operasi transformasi.");
  return stack
    .filter((item) => item.enabled)
    .reduce<Affine>(
      (acc, item) => {
        const next = transformAffine(item);
        return { a: matmul(next.a, acc.a), t: vadd(matvec(next.a, acc.t), next.t) };
      },
      { a: identity(), t: origin },
    );
}
