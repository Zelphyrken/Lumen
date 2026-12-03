import { divide, sqrt, multiply, sign, add, fraction, ZERO, negate } from "../arithmetic/exact";
import {
  dot,
  centroid,
  cross,
  vsub,
  zeroVector,
  normalize,
  type Vec3,
} from "../linear-algebra/operations";
import { MathError } from "../validation/errors";
export function faceData(points: readonly [Vec3, Vec3, Vec3]) {
  const u = vsub(points[1], points[0]),
    v = vsub(points[2], points[0]),
    normal = cross(u, v),
    center = centroid(points);
  return {
    u,
    v,
    normal,
    center,
    unit: zeroVector(normal) ? null : normalize(normal),
    degenerate: zeroVector(normal),
  };
}
export function lighting(normal: Vec3, direction: Vec3) {
  if (zeroVector(normal))
    throw new MathError(
      "DEGENERATE_GEOMETRY",
      "Permukaan degeneratif tidak mempunyai normal satuan. Gunakan tiga titik yang tidak segaris.",
    );
  if (zeroVector(direction))
    throw new MathError(
      "ZERO_VECTOR",
      "Arah cahaya nol: point light berada pada centroid atau arah directional nol. Ubah posisi/arah cahaya.",
    );
  const numerator = dot(normal, direction),
    denominator = sqrt(multiply(dot(normal, normal), dot(direction, direction)));
  const raw = divide(numerator, denominator),
    diffuse = sign(numerator) < 0 ? ZERO : raw;
  return {
    raw,
    diffuse,
    ambient: fraction(1, 5),
    intensity: add(fraction(1, 5), multiply(fraction(4, 5), diffuse)),
    unitLight: normalize(direction),
  };
}
export function facing(
  normal: Vec3,
  center: Vec3,
  eye: Vec3,
  forward: Vec3,
  mode: "orthographic" | "perspective",
) {
  const view =
    mode === "orthographic" ? (forward.map(negate) as unknown as Vec3) : vsub(eye, center);
  if (zeroVector(normal) || zeroVector(view))
    return { raw: null, label: "Orientasi tidak terdefinisi", view };
  const raw = dot(normal, view),
    s = sign(raw);
  return { raw, label: s > 0 ? "Front-facing" : s < 0 ? "Back-facing" : "Edge-on", view };
}
