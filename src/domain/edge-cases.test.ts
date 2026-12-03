import { describe, it, expect } from "vitest";
import {
  scalar,
  integer,
  fraction,
  fromRational,
  add,
  multiply,
  divide,
  subtract,
  sqrt,
  sign,
  key,
  ONE,
  ZERO,
  plain,
  latex,
  approximate,
  integerSqrt,
  type Exact,
} from "./arithmetic/exact";
import { rational, parseDecimalToken, parseRational, rtext } from "./arithmetic/rational";
import {
  vector,
  norm,
  normalize,
  dot,
  origin,
  identity,
  matrix,
  matmul,
  matvec,
  determinant,
  transpose,
  vadd,
  scale,
} from "./linear-algebra/operations";
import {
  rotation,
  trigDegrees,
  compose,
  transformAffine,
  type Transform,
} from "./transformations/transforms";
import { projection, perspective, cameraBasis, worldToCamera } from "./camera/camera";
import { faceData, lighting, facing } from "./lighting/lighting";
import { builtin, meshEdges, type Builtin } from "./geometry/meshes";
import { messageOf } from "./validation/errors";
const v = (values: number[]) => vector(values.map(integer));
describe("Domain boundaries and invariants", () => {
  it("validates dimensions before computing", () => {
    expect(() => vector([ONE])).toThrow();
    expect(() => dot([], [])).toThrow();
    expect(() => dot([ONE], [ONE, ZERO])).toThrow();
    expect(() => matrix([])).toThrow();
    expect(() => matrix([[]])).toThrow();
    expect(() => matrix([[ONE], [ONE, ZERO]])).toThrow();
    expect(() => matmul([[ONE]], identity())).toThrow();
    expect(() => matvec([[ONE]], origin)).toThrow();
    expect(() => determinant([[ONE]])).toThrow();
    expect(transpose([[ONE, ZERO]])).toEqual([[ONE], [ZERO]]);
  });
  it("normalizes fractional and general radical vectors exactly", () => {
    for (const x of [vector([fraction(1, 2), ONE, ZERO]), v([1, 1, 1]), v([1, 2, 3])]) {
      const unit = normalize(x);
      expect(key(dot(unit, unit))).toBe(key(ONE));
      expect(key(norm(unit))).toBe(key(ONE));
    }
    expect(norm(origin)).toEqual(ZERO);
  });
  it("supports all built-in geometry with stable index ranges", () => {
    for (const kind of ["triangle", "cube", "pyramid", "octahedron", "bottle"] as Builtin[]) {
      const mesh = builtin(kind, "fixed-id");
      expect(mesh.id).toBe("fixed-id");
      expect(mesh.vertices.length).toBeGreaterThanOrEqual(3);
      expect(mesh.faces.length).toBeGreaterThan(0);
      expect(mesh.faces.flat().every((i) => i >= 0 && i < mesh.vertices.length)).toBe(true);
      expect(meshEdges(mesh).length).toBeGreaterThanOrEqual(3);
      expect(
        mesh.vertices.every((p) =>
          p.every((c) => {
            const [n, d = "1"] = c.split("/");
            return Number.isFinite(Number(n) / Number(d));
          }),
        ),
      ).toBe(true);
    }
  });
  it("handles singular and disabled transforms without inventing inverses", () => {
    const common = { id: "id", label: "label", enabled: true };
    const scaleOp: Transform = { ...common, kind: "scale", values: ["0", "1", "1"] };
    expect(key(determinant(compose([scaleOp]).a))).toBe(key(ZERO));
    expect(compose([{ ...scaleOp, enabled: false }]).a).toEqual(identity());
    expect(() => compose(Array.from({ length: 33 }, () => scaleOp))).toThrow();
    expect(() => transformAffine({ ...common, kind: "matrix", cells: [["1"]] })).toThrow();
    expect(() =>
      transformAffine({ ...common, kind: "shear", target: "X", reference: "X", factor: "1" }),
    ).toThrow();
    expect(() => rotation("Z", 12)).toThrow();
    expect(() => trigDegrees(1.5)).toThrow();
    for (const axis of ["X", "Y", "Z"] as const) {
      const a = rotation(axis, -90);
      expect(matmul(transpose(a), a)).toEqual(identity());
    }
  });
  it("rejects unsafe imported tokens and over-budget manual values", () => {
    expect(rtext(parseDecimalToken("1e2"))).toBe("100");
    expect(rtext(parseDecimalToken("0"))).toBe("0");
    expect(rtext(parseRational("-1/-2"))).toBe("1/2");
    expect(() => parseRational("-101")).toThrow();
    expect(() => parseRational("1".repeat(97))).toThrow();
    expect(() => parseDecimalToken("1".repeat(97))).toThrow();
    expect(() => parseDecimalToken(".125")).toThrow();
    expect(() => integerSqrt(-1n)).toThrow();
    expect(integerSqrt(0n)).toBe(0n);
  });
  it("rejects invalid projection distance but keeps legitimate negative algebraic depth", () => {
    expect(() => perspective(v([2, 4, 4]), ZERO)).toThrow();
    expect(() => perspective(v([2, 4, 4]), integer(-1))).toThrow();
    expect(projection(v([2, 3, 4]), "orthographic", "XZ", ONE)).toEqual([integer(2), integer(4)]);
    expect(projection(v([2, 3, 4]), "orthographic", "YZ", ONE)).toEqual([integer(3), integer(4)]);
    expect(projection(v([2, 4, 4]), "perspective", "XY", integer(2))).toEqual([ONE, integer(2)]);
  });
  it("handles point lights, negative facing, edge-on and undefined viewing directions", () => {
    expect(() => lighting(origin, v([0, 0, 1]))).toThrow();
    expect(facing(v([0, 0, 1]), origin, v([0, 0, -1]), v([0, 0, 1]), "perspective").label).toBe(
      "Back-facing",
    );
    expect(facing(v([0, 0, 1]), origin, v([1, 0, 0]), v([1, 0, 0]), "perspective").label).toBe(
      "Edge-on",
    );
    expect(facing(origin, origin, origin, origin, "perspective").raw).toBeNull();
    expect(facing(v([0, 0, 1]), origin, origin, origin, "perspective").raw).toBeNull();
    const f = faceData([origin, v([2, 0, 0]), v([0, 2, 0])]);
    expect(f.degenerate).toBe(false);
    expect(key(lighting(f.normal, v([0, 0, 1])).intensity)).toBe(key(ONE));
  });
  it("verifies an arbitrary rational camera basis algebraically", () => {
    const basis = cameraBasis(v([3, 4, 5]), v([1, 0, 0]), v([0, 1, 0]));
    for (const a of [basis.r, basis.u, basis.f]) expect(key(dot(a, a))).toBe(key(ONE));
    expect(key(dot(basis.r, basis.u))).toBe(key(ZERO));
    expect(worldToCamera(v([3, 4, 5]), v([3, 4, 5]), basis.matrix)).toEqual(origin);
  });
  it("preserves exact expression values through multiplication and quotient rules", () => {
    const a = sqrt(integer(5)),
      b = sqrt(integer(7)),
      root13 = sqrt(integer(13));
    expect(key(subtract(a, a))).toBe(key(ZERO));
    expect(key(add(a, a))).toBe(key(multiply(integer(2), a)));
    expect(key(divide(a, a))).toBe(key(ONE));
    expect(key(multiply(divide(ONE, add(a, b)), add(a, b)))).toBe(key(ONE));
    expect(sign(multiply(integer(-2), root13))).toBe(-1);
    expect(sign(divide(integer(-2), root13))).toBe(-1);
    expect(plain(fraction(1, 2))).toBe("(1/2)");
    expect(plain(root13)).toBe("√(13)");
    expect(approximate(add(a, b))).toBeCloseTo(Math.sqrt(5) + Math.sqrt(7));
    expect(approximate(multiply(a, b))).toBeCloseTo(Math.sqrt(35));
    expect(approximate(divide(ONE, add(a, b)))).toBeCloseTo(1 / (Math.sqrt(5) + Math.sqrt(7)));
    expect(latex(divide(ONE, add(a, b)))).toContain("\\frac");
  });
  it("reports undecidable symbolic predicates instead of using an epsilon", () => {
    const x: Exact = { kind: "symbol", name: "x" };
    expect(() => sign(x)).toThrow();
    expect(() => approximate(x)).toThrow();
    expect(latex(x)).toBe("x");
    expect(key(x)).toBe("symbol(x)");
    expect(latex({ kind: "symbol", name: "<script>" })).toBe("\\text{simbol}");
    expect(() => sign(add(sqrt(integer(5)), multiply(integer(-1), sqrt(integer(7)))))).toThrow();
    expect(messageOf("unknown")).toContain("Operasi gagal");
    expect(messageOf(new Error("example"))).toBe("example");
    expect(sign(add())).toBe(0);
    expect(key(fromRational(rational(2, 4)))).toBe(key(scalar("1/2")));
    expect(vadd(origin, scale(v([1, 2, 3]), ZERO))).toEqual(origin);
  });
  it("converts large canonical rational coefficients at the numeric boundary", () => {
    const huge = 10n ** 400n;
    expect(approximate(fromRational(rational(huge + 1n, huge - 1n)))).toBeCloseTo(1, 14);
    expect(approximate(fromRational(rational(-huge - 1n, huge - 1n)))).toBeCloseTo(-1, 14);
    const tiny = approximate(fromRational(rational(huge + 1n, 10n ** 700n)));
    expect(tiny).toBeGreaterThan(0);
    expect(tiny / 1e-300).toBeCloseTo(1, 14);
  });
});
