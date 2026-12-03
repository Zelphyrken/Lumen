import { it, expect } from "vitest";
import { integer, scalar, sqrt, key, ONE, ZERO } from "./arithmetic/exact";
import {
  vector,
  vsub,
  vadd,
  norm,
  normalize,
  scale,
  matmul,
  matvec,
} from "./linear-algebra/operations";
import { rotation, compose, applyAffine } from "./transformations/transforms";

// Transcribed from the supplied PDF after reading text and rendered pages.
// SHA-256 and the distinction between verbatim examples and 3D embeddings: docs/academic/source-map.md.
const v = (values: number[]) => vector(values.map(integer));
const m = (values: number[][]) => values.map((row) => row.map(integer));
const keys = (values: readonly ReturnType<typeof integer>[]) => values.map(key);

it("PDF p.214: A(1,2), B(4,6) give displacement (3,4), embedded at z=0", () => {
  expect(keys(vsub(v([4, 6, 0]), v([1, 2, 0])))).toEqual(keys(v([3, 4, 0])));
});
it("PDF p.215: norm and unit vector retain the exact 3-4-5 relation", () => {
  expect(key(norm(v([3, 4, 0])))).toBe(key(integer(5)));
  expect(keys(normalize(v([3, 4, 0])))).toEqual([scalar("3/5"), scalar("4/5"), ZERO].map(key));
});
it("PDF p.216: addition, subtraction and scalar multiplication match the slide", () => {
  const u = v([2, 1, 0]),
    w = v([1, 3, 0]);
  expect(keys(vadd(u, w))).toEqual(keys(v([3, 4, 0])));
  expect(keys(vsub(u, w))).toEqual(keys(v([1, -2, 0])));
  expect(keys(scale(v([2, -1, 3]), integer(3)))).toEqual(keys(v([6, -3, 9])));
});
it("PDF p.268: the rectangular standard matrix maps (1,2) to (4,-5,11)", () => {
  const output = matmul(
    m([
      [2, 1],
      [3, -4],
      [1, 5],
    ]),
    m([[1], [2]]),
  );
  expect(output.map((row) => row.map(key))).toEqual(
    m([[4], [-5], [11]]).map((row) => row.map(key)),
  );
});
it("PDF p.271: composition applies the rightmost matrix first and depends on order", () => {
  const a = m([
      [1, 1],
      [0, 2],
    ]),
    b = m([
      [3, 0],
      [1, -1],
    ]);
  expect(matmul(b, a).map((row) => row.map(key))).toEqual(
    m([
      [3, 3],
      [1, -1],
    ]).map((row) => row.map(key)),
  );
  expect(matmul(a, b).map((row) => row.map(key))).toEqual(
    m([
      [4, -1],
      [2, -2],
    ]).map((row) => row.map(key)),
  );
  expect(matmul(matmul(b, a), m([[1], [1]])).map((row) => row.map(key))).toEqual(
    m([[6], [0]]).map((row) => row.map(key)),
  );
});
it("PDF p.279: counterclockwise 30-degree rotation gives exact radical coordinates", () => {
  expect(keys(matvec(rotation("Z", 30), v([2, 0, 0])))).toEqual(
    [sqrt(integer(3)), ONE, ZERO].map(key),
  );
  expect(keys(matvec(rotation("Z", 30), v([0, 2, 0])))).toEqual(
    [integer(-1), sqrt(integer(3)), ZERO].map(key),
  );
});
it("PDF p.280: projection onto the x-axis takes (4,7) to (4,0), embedded at z=0", () => {
  expect(
    keys(
      matvec(
        m([
          [1, 0, 0],
          [0, 0, 0],
          [0, 0, 0],
        ]),
        v([4, 7, 0]),
      ),
    ),
  ).toEqual(keys(v([4, 0, 0])));
});
it("PDF p.285: translation by (2,4) moves every square vertex and is affine", () => {
  const transform = compose([
    {
      id: "pdf-285",
      label: "Translasi PDF",
      enabled: true,
      kind: "translation",
      values: ["2", "4", "0"],
    },
  ]);
  const inputs = [
      [2, 2, 0],
      [4, 2, 0],
      [4, 4, 0],
      [2, 4, 0],
    ],
    outputs = [
      [4, 6, 0],
      [6, 6, 0],
      [6, 8, 0],
      [4, 8, 0],
    ];
  expect(inputs.map((point) => keys(applyAffine(transform, v(point))))).toEqual(
    outputs.map((point) => keys(v(point))),
  );
  expect(keys(applyAffine(transform, v([0, 0, 0])))).toEqual(keys(v([2, 4, 0])));
});
