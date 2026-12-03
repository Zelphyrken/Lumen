import { it, expect } from "vitest";
import fixtures from "../../tests/fixtures/sympy.json";
import {
  integer,
  scalar,
  fromRational,
  add,
  multiply,
  divide,
  sqrt,
  ONE,
  key,
  sign,
} from "./arithmetic/exact";
import { rational } from "./arithmetic/rational";
import { vector, dot, cross, matvec } from "./linear-algebra/operations";
const basis = [ONE, sqrt(integer(2)), sqrt(integer(3)), sqrt(integer(6))];
it("matches seeded SymPy vector fixtures exactly", () => {
  for (const f of fixtures.vectors) {
    const u = vector(f.u.map(integer)),
      v = vector(f.v.map(integer));
    expect(key(dot(u, v))).toBe(key(scalar(f.dot, 1000)));
    expect(cross(u, v).map(key)).toEqual(f.cross.map((c) => key(scalar(c, 1000))));
  }
});
it("matches seeded SymPy matrix fixtures exactly", () => {
  for (const f of fixtures.matrices)
    expect(
      matvec(
        f.a.map((row) => row.map(integer)),
        vector(f.x.map(integer)),
      ).map(key),
    ).toEqual(f.result.map((c) => key(scalar(c, 1000))));
});
it("matches exact algebraic signs and inverses from SymPy", () => {
  for (const f of fixtures.field) {
    const value = add(...f.c.map((c, i) => multiply(integer(c), basis[i])));
    expect(sign(value)).toBe(f.sign);
    if (f.inverse)
      expect(key(divide(ONE, value))).toBe(
        key(
          add(
            ...f.inverse.map((c, i) => {
              const [n, d = "1"] = c.split("/");
              return multiply(fromRational(rational(BigInt(n), BigInt(d))), basis[i]);
            }),
          ),
        ),
      );
  }
});
