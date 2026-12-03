import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { rational, parseRational, parseDecimalToken, rtext, gcd } from "./arithmetic/rational";
import {
  integer,
  fraction,
  add,
  multiply,
  subtract,
  divide,
  sqrt,
  key,
  sign,
  isZero,
  latex,
  approximate,
  ZERO,
  ONE,
} from "./arithmetic/exact";
import {
  vector,
  vsub,
  vadd,
  scale,
  norm,
  normalize,
  dot,
  cross,
  matvec,
  identity,
  matmul,
  transpose,
  determinant,
  origin,
  type Vec3,
} from "./linear-algebra/operations";
import { rotation, compose, applyAffine, type Transform } from "./transformations/transforms";
import { cameraBasis, worldToCamera, projection, perspective } from "./camera/camera";
import { lighting, faceData, facing } from "./lighting/lighting";
const v = (a: number[]) => vector(a.map(integer));
const eq = (a: Vec3, b: Vec3) => expect(a.map(key)).toEqual(b.map(key));
const property = { seed: 20261203, numRuns: 120 };
describe("Canonical rational arithmetic / FR-MTH-01", () => {
  it("normalizes signs, gcd, zero, precision and decimal source tokens", () => {
    expect(gcd(-12n, 18n)).toBe(6n);
    expect(rtext(rational(-4, -8))).toBe("1/2");
    expect(rtext(rational(0, 9))).toBe("0");
    expect(rtext(parseDecimalToken("0.125"))).toBe("1/8");
    expect(rtext(parseDecimalToken("-1.25e2"))).toBe("-125");
    expect(latex(add(fraction(1, 3), fraction(1, 6)))).toBe("\\frac{1}{2}");
    expect(rtext(rational(9007199254740993n))).toBe("9007199254740993");
  });
  it.each(["1/0", "abc", "NaN", "Infinity", "1.5", "2//", "101", "1/1001"])(
    "rejects invalid manual input %s",
    (text) => expect(() => parseRational(text)).toThrow(),
  );
  it("rejects pathological tokens and complexity", () => {
    expect(() => parseDecimalToken("Infinity")).toThrow();
    expect(() => parseDecimalToken("1e999")).toThrow();
    expect(() => rational(10n ** 4096n)).toThrow();
    expect(() => sqrt(integer(-1))).toThrow();
    expect(() => divide(ONE, ZERO)).toThrow();
  });
});
describe("Exact algebraic field and expression tree", () => {
  it("simplifies roots and preserves small nonzero values", () => {
    expect(latex(sqrt(integer(8)))).toBe("2\\sqrt{2}");
    expect(latex(sqrt(integer(25)))).toBe("5");
    expect(latex(sqrt(fraction(1, 4)))).toBe("\\frac{1}{2}");
    expect(isZero(fraction(1, 10n ** 60n))).toBe(false);
  });
  it("multiplies and inverts multiquadratic values exactly", () => {
    const a = add(ONE, sqrt(integer(2)), sqrt(integer(3)), sqrt(integer(6)));
    expect(key(multiply(a, divide(ONE, a)))).toBe(key(ONE));
    expect(sign(subtract(sqrt(integer(2)), ONE))).toBe(1);
    expect(sign(subtract(sqrt(integer(2)), integer(2)))).toBe(-1);
    expect(sign(subtract(sqrt(integer(3)), sqrt(integer(2))))).toBe(1);
  });
  it("keeps general radicals exact and cancels normalized products", () => {
    const length = sqrt(integer(13));
    expect(latex(length)).toBe("\\sqrt{13}");
    expect(key(multiply(length, length))).toBe(key(integer(13)));
    expect(key(dot(normalize(v([2, 3, 0])), normalize(v([2, 3, 0]))))).toBe(key(ONE));
    expect(approximate(length)).toBeCloseTo(Math.sqrt(13));
  });
});
describe("Module acceptance fixtures M01–M06", () => {
  it("M01 displacement, length and unit vector", () => {
    const x = vsub(v([4, 5, 0]), v([1, 1, 0]));
    eq(x, v([3, 4, 0]));
    expect(key(norm(x))).toBe(key(integer(5)));
    eq(normalize(x), vector([fraction(3, 5), fraction(4, 5), ZERO]));
    expect(() => normalize(origin)).toThrow();
  });
  it("M02 matrix, rotation, reflection, scaling, shear and affine composition", () => {
    const a = [
      [2, 1, 0],
      [0, 3, 0],
      [0, 0, 1],
    ].map((r) => r.map(integer));
    eq(matvec(a, v([1, 2, 3])), v([4, 6, 3]));
    eq(matvec(rotation("Z", 90), v([1, 0, 0])), v([0, 1, 0]));
    const ops: Transform[] = [
      { id: "1", label: "t", enabled: true, kind: "translation", values: ["1", "0", "0"] },
      { id: "2", label: "r", enabled: true, kind: "rotation", axis: "Z", angle: 90 },
    ];
    eq(applyAffine(compose(ops), origin), v([0, 1, 0]));
    eq(applyAffine(compose([...ops].reverse()), origin), v([1, 0, 0]));
    eq(
      applyAffine(
        compose([{ id: "a", label: "ref", enabled: true, kind: "reflection", axis: "X" }]),
        v([2, 3, 1]),
      ),
      v([-2, 3, 1]),
    );
    eq(
      applyAffine(
        compose([
          { id: "a", label: "scale", enabled: true, kind: "scale", values: ["1/2", "1/2", "1/2"] },
        ]),
        v([1, 2, 3]),
      ),
      vector([fraction(1, 2), ONE, fraction(3, 2)]),
    );
    eq(
      applyAffine(
        compose([
          {
            id: "a",
            label: "shear",
            enabled: true,
            kind: "shear",
            target: "X",
            reference: "Y",
            factor: "2",
          },
        ]),
        v([3, 1, 0]),
      ),
      v([5, 1, 0]),
    );
    expect(
      isZero(
        determinant([
          [ONE, ZERO, ZERO],
          [ZERO, ZERO, ZERO],
          [ZERO, ZERO, ONE],
        ]),
      ),
    ).toBe(true);
  });
  it("M03 cross and degeneracy", () => {
    const f = faceData([origin, v([2, 0, 0]), v([0, 2, 0])]);
    eq(f.normal, v([0, 0, 4]));
    eq(f.unit!, v([0, 0, 1]));
    expect(isZero(dot(f.normal, f.u))).toBe(true);
    expect(faceData([origin, v([1, 0, 0]), v([2, 0, 0])]).unit).toBeNull();
  });
  it("M04 raw dot differs from diffuse and point-light direction can be undefined", () => {
    expect(isZero(dot(v([1, 2, 0]), v([2, -1, 0])))).toBe(true);
    expect(key(lighting(v([0, 0, 1]), v([3, 0, 4])).diffuse)).toBe(key(fraction(4, 5)));
    const negative = lighting(v([0, 0, 1]), v([0, 0, -1]));
    expect(key(negative.raw)).toBe(key(integer(-1)));
    expect(isZero(negative.diffuse)).toBe(true);
    expect(() => lighting(v([0, 0, 1]), origin)).toThrow();
    expect(facing(v([0, 0, 1]), origin, v([0, 0, 5]), v([0, 0, -5]), "orthographic").label).toBe(
      "Front-facing",
    );
  });
  it("M05 valid and invalid cameras", () => {
    const basis = cameraBasis(v([0, 0, 5]), origin, v([0, 1, 0]));
    eq(basis.f, v([0, 0, -1]));
    eq(basis.r, v([1, 0, 0]));
    eq(basis.u, v([0, 1, 0]));
    eq(worldToCamera(v([2, 1, 0]), v([0, 0, 5]), basis.matrix), v([2, 1, 5]));
    expect(() => cameraBasis(origin, origin, v([0, 1, 0]))).toThrow();
    expect(() => cameraBasis(v([0, 5, 0]), origin, v([0, 1, 0]))).toThrow();
  });
  it("M06 orthographic, perspective and zero/negative depth", () => {
    expect(projection(v([2, 3, 4]), "orthographic", "XY", integer(2)).map(key)).toEqual(
      v([2, 3, 0]).slice(0, 2).map(key),
    );
    expect(perspective(v([2, 4, 4]), integer(2)).map(key)).toEqual([ONE, integer(2)].map(key));
    expect(perspective(v([2, 4, 8]), integer(2)).map(key)).toEqual([fraction(1, 2), ONE].map(key));
    expect(() => perspective(v([2, 4, 0]), integer(2))).toThrow();
    expect(perspective(v([2, 4, -4]), integer(2)).map(sign)).toEqual([-1, -1]);
  });
});
describe("Reproducible property tests / PRD §35.3", () => {
  const vec = fc
    .tuple(
      fc.integer({ min: -5, max: 5 }),
      fc.integer({ min: -5, max: 5 }),
      fc.integer({ min: -5, max: 5 }),
    )
    .map(v);
  it("dot symmetry and distributivity; cross anti-commutativity and perpendicularity", () =>
    fc.assert(
      fc.property(vec, vec, vec, (a, b, c) => {
        expect(key(dot(a, b))).toBe(key(dot(b, a)));
        expect(key(dot(a, vadd(b, c)))).toBe(key(add(dot(a, b), dot(a, c))));
        eq(cross(a, b), scale(cross(b, a), integer(-1)));
        expect(isZero(dot(cross(a, b), a))).toBe(true);
        expect(isZero(dot(cross(a, b), b))).toBe(true);
      }),
      property,
    ));
  it("rotation preserves norm and orthonormality at all supported angles", () =>
    fc.assert(
      fc.property(
        vec,
        fc.constantFrom(0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330),
        (x, angle) => {
          const a = rotation("Y", angle);
          expect(key(dot(matvec(a, x), matvec(a, x)))).toBe(key(dot(x, x)));
          expect(matmul(transpose(a), a).map((r) => r.map(key))).toEqual(
            identity().map((r) => r.map(key)),
          );
        },
      ),
      property,
    ));
  it("matrix identity, composition and linearity", () =>
    fc.assert(
      fc.property(vec, vec, (x, y) => {
        const a = rotation("Z", 30),
          b = rotation("X", 45);
        eq(matvec(identity(), x), x);
        eq(matvec(b, matvec(a, x)), matvec(matmul(b, a), x));
        eq(matvec(a, vadd(x, y)), vadd(matvec(a, x), matvec(a, y)));
      }),
      property,
    ));
});
