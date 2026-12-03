import {
  rational,
  radd,
  rmul,
  rneg,
  rsub,
  rdiv,
  rsign,
  rtext,
  type Rational,
  parseRational,
} from "./rational";
import { MathError } from "../validation/errors";
type Coefficients = readonly [Rational, Rational, Rational, Rational];
export type Exact =
  | { readonly kind: "field"; readonly c: Coefficients }
  | { readonly kind: "sqrt"; readonly value: Exact }
  | { readonly kind: "sum"; readonly terms: readonly Exact[] }
  | { readonly kind: "product"; readonly factors: readonly Exact[] }
  | { readonly kind: "quotient"; readonly top: Exact; readonly bottom: Exact }
  | { readonly kind: "symbol"; readonly name: string };
const z = rational(0);
const field = (c: Coefficients): Exact => Object.freeze({ kind: "field", c: Object.freeze(c) });
export const integer = (n: number | bigint): Exact => field([rational(n), z, z, z]);
export const fromRational = (n: Rational): Exact => field([n, z, z, z]);
export const scalar = (text: string, limit = 100): Exact =>
  fromRational(parseRational(text, limit));
export const fraction = (n: number | bigint, d: number | bigint): Exact =>
  fromRational(rational(n, d));
export const ZERO = integer(0),
  ONE = integer(1);
export function key(a: Exact): string {
  switch (a.kind) {
    case "field":
      return a.c.map(rtext).join(",");
    case "sqrt":
      return `sqrt(${key(a.value)})`;
    case "symbol":
      return `symbol(${a.name})`;
    case "sum":
      return `sum(${a.terms.map(key).join(";")})`;
    case "product":
      return `product(${a.factors.map(key).join(";")})`;
    case "quotient":
      return `div(${key(a.top)};${key(a.bottom)})`;
  }
}
function q2sign(a: Rational, b: Rational): -1 | 0 | 1 {
  const sa = rsign(a),
    sb = rsign(b);
  if (sb === 0) return sa;
  if (sa === 0 || sa === sb) return sb;
  return (rsign(rsub(rmul(a, a), rmul(rational(2), rmul(b, b)))) * sa) as -1 | 0 | 1;
}
export function sign(a: Exact): -1 | 0 | 1 {
  switch (a.kind) {
    case "field": {
      const [p, q, r, s] = a.c,
        sa = q2sign(p, q),
        sb = q2sign(r, s);
      if (sb === 0) return sa;
      if (sa === 0 || sa === sb) return sb;
      const aa = radd(rmul(p, p), rmul(rational(2), rmul(q, q)));
      const bb = radd(rmul(r, r), rmul(rational(2), rmul(s, s)));
      return (q2sign(
        rsub(aa, rmul(rational(3), bb)),
        rsub(rmul(rational(2), rmul(p, q)), rmul(rational(6), rmul(r, s))),
      ) * sa) as -1 | 0 | 1;
    }
    case "sqrt":
      return sign(a.value);
    case "product":
      return a.factors.reduce<number>((v, f) => v * sign(f), 1) as -1 | 0 | 1;
    case "quotient":
      return (sign(a.top) * sign(a.bottom)) as -1 | 0 | 1;
    case "sum": {
      const signs = a.terms.map(sign).filter((s) => s !== 0);
      if (!signs.length) return 0;
      if (signs.every((s) => s === signs[0])) return signs[0];
      throw new MathError(
        "OUTSIDE_SUPPORTED_DOMAIN",
        "Tanda ekspresi akar campuran ini belum dapat diputuskan secara eksak. Gunakan input rasional atau sudut istimewa.",
      );
    }
    case "symbol":
      throw new MathError(
        "OUTSIDE_SUPPORTED_DOMAIN",
        "Simbol belum mempunyai nilai numerik eksak.",
      );
  }
}
export const isZero = (a: Exact): boolean => sign(a) === 0;
const isOne = (a: Exact): boolean => a.kind === "field" && key(a) === "1,0,0,0";
function fieldMul(a: Coefficients, b: Coefficients): Exact {
  const result = [z, z, z, z];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const repeated = i & j;
      const factor = (repeated & 1 ? 2 : 1) * (repeated & 2 ? 3 : 1);
      result[i ^ j] = radd(result[i ^ j], rmul(rmul(a[i], b[j]), rational(factor)));
    }
  return field(result as unknown as Coefficients);
}
export function add(...values: Exact[]): Exact {
  const terms = values.flatMap((v) => (v.kind === "sum" ? [...v.terms] : [v]));
  let constant: Exact = ZERO;
  const grouped = new Map<string, { coefficient: Exact; rest: Exact }>();
  for (const term of terms) {
    if (term.kind === "field" && constant.kind === "field") {
      const c = constant.c;
      constant = field(term.c.map((v, i) => radd(v, c[i])) as unknown as Coefficients);
      continue;
    }
    const coefficient =
      term.kind === "product" && term.factors[0].kind === "field" ? term.factors[0] : ONE;
    const rest =
      term.kind === "product" && term.factors[0].kind === "field"
        ? multiply(...term.factors.slice(1))
        : term;
    const id = key(rest),
      previous = grouped.get(id);
    grouped.set(id, {
      coefficient: previous ? add(previous.coefficient, coefficient) : coefficient,
      rest,
    });
  }
  const result = [...grouped.values()]
    .filter((v) => !isZero(v.coefficient))
    .map((v) => multiply(v.coefficient, v.rest));
  if (!isZero(constant)) result.push(constant);
  result.sort((a, b) => key(a).localeCompare(key(b)));
  return result.length === 0
    ? ZERO
    : result.length === 1
      ? result[0]
      : Object.freeze({ kind: "sum", terms: Object.freeze(result) });
}
export const negate = (a: Exact) => multiply(integer(-1), a);
export const subtract = (a: Exact, b: Exact) => add(a, negate(b));
export function multiply(...values: Exact[]): Exact {
  const factors = values.flatMap((v) => (v.kind === "product" ? [...v.factors] : [v]));
  if (factors.some((v) => v.kind === "quotient"))
    return divide(
      multiply(...factors.map((v) => (v.kind === "quotient" ? v.top : v))),
      multiply(...factors.flatMap((v) => (v.kind === "quotient" ? [v.bottom] : []))),
    );
  let coefficient: Exact = ONE;
  const rest: Exact[] = [];
  for (const factor of factors) {
    if (factor.kind === "field" && coefficient.kind === "field")
      coefficient = fieldMul(coefficient.c, factor.c);
    else rest.push(factor);
  }
  if (isZero(coefficient)) return ZERO;
  const roots = rest.filter((v) => v.kind === "sqrt") as Extract<Exact, { kind: "sqrt" }>[];
  const others = rest.filter((v) => v.kind !== "sqrt");
  for (let i = 0; i < roots.length; i++)
    for (let j = i + 1; j < roots.length; j++)
      if (key(roots[i].value) === key(roots[j].value))
        return multiply(
          coefficient,
          roots[i].value,
          ...roots.filter((_, k) => k !== i && k !== j),
          ...others,
        );
  if (roots.length > 1)
    return multiply(coefficient, sqrt(multiply(...roots.map((v) => v.value))), ...others);
  if (!others.length && roots.length === 0) return coefficient;
  const sorted = [...others, ...roots].sort((a, b) => key(a).localeCompare(key(b)));
  if (!isOne(coefficient)) sorted.unshift(coefficient);
  return sorted.length === 1
    ? sorted[0]
    : Object.freeze({ kind: "product", factors: Object.freeze(sorted) });
}
function inverseField(a: Extract<Exact, { kind: "field" }>): Exact {
  const [p, q, r, s] = a.c;
  const conjugates = [
    field([p, rneg(q), r, rneg(s)]),
    field([p, q, rneg(r), rneg(s)]),
    field([p, rneg(q), rneg(r), s]),
  ];
  const top = multiply(...conjugates),
    norm = multiply(a, top);
  if (norm.kind !== "field" || norm.c.slice(1).some((c) => c.n !== 0n))
    throw new MathError("OUTSIDE_SUPPORTED_DOMAIN", "Invers di luar domain algebraik.");
  return top.kind === "field"
    ? field(top.c.map((c) => rdiv(c, norm.c[0])) as unknown as Coefficients)
    : ZERO;
}
export function divide(top: Exact, bottom: Exact): Exact {
  if (isZero(bottom))
    throw new MathError(
      "DIVISION_BY_ZERO",
      "Pembagian dengan nol tidak terdefinisi. Periksa penyebut atau panjang vektor.",
    );
  if (isZero(top)) return ZERO;
  if (key(top) === key(bottom)) return ONE;
  if (bottom.kind === "product")
    return bottom.factors.reduce((value, factor) => divide(value, factor), top);
  if (top.kind === "quotient") return divide(top.top, multiply(top.bottom, bottom));
  if (bottom.kind === "field") return multiply(top, inverseField(bottom));
  if (bottom.kind === "sqrt") return divide(multiply(top, bottom), bottom.value);
  return Object.freeze({ kind: "quotient", top, bottom });
}
export function integerSqrt(n: bigint): bigint {
  if (n < 0n)
    throw new MathError(
      "OUTSIDE_SUPPORTED_DOMAIN",
      "Akar negatif tidak termasuk bilangan real yang didukung.",
    );
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2)),
    next = (x + n / x) / 2n;
  while (next < x) {
    x = next;
    next = (x + n / x) / 2n;
  }
  return x;
}
export function sqrt(value: Exact): Exact {
  const s = sign(value);
  if (s < 0)
    throw new MathError(
      "OUTSIDE_SUPPORTED_DOMAIN",
      "Akar bilangan negatif tidak termasuk domain real Lumen.",
    );
  if (s === 0) return ZERO;
  if (value.kind === "field" && value.c.slice(1).every((c) => c.n === 0n)) {
    const { n, d } = value.c[0],
      rn = integerSqrt(n),
      rd = integerSqrt(d);
    if (rn * rn === n && rd * rd === d) return fromRational(rational(rn, rd));
    let remainder = n * d,
      outside = 1n;
    for (let factor = 2n; factor * factor <= remainder && factor <= 10000n; factor++) {
      while (remainder % (factor * factor) === 0n) {
        remainder /= factor * factor;
        outside *= factor;
      }
    }
    if ([1n, 2n, 3n, 6n].includes(remainder)) {
      const c = [z, z, z, z];
      c[[1n, 2n, 3n, 6n].indexOf(remainder)] = rational(outside, d);
      return field(c as unknown as Coefficients);
    }
    if (outside !== 1n || d !== 1n)
      return multiply(
        fromRational(rational(outside, d)),
        Object.freeze({ kind: "sqrt", value: integer(remainder) }),
      );
  }
  return Object.freeze({ kind: "sqrt", value });
}
function approximateRational(value: Rational): number {
  const n = Number(value.n),
    d = Number(value.d);
  if (Number.isFinite(n) && Number.isFinite(d)) return n / d;
  const absolute = value.n < 0n ? -value.n : value.n,
    numeratorShift = Math.max(0, absolute.toString(2).length - 54),
    denominatorShift = Math.max(0, value.d.toString(2).length - 54),
    mantissa =
      Number(absolute >> BigInt(numeratorShift)) / Number(value.d >> BigInt(denominatorShift)),
    exponent = numeratorShift - denominatorShift,
    scale = Math.max(-1022, Math.min(1023, exponent));
  return (value.n < 0n ? -1 : 1) * mantissa * 2 ** scale * 2 ** (exponent - scale);
}
export function approximate(a: Exact): number {
  switch (a.kind) {
    case "field":
      return a.c.reduce(
        (sum, c, i) =>
          sum + approximateRational(c) * [1, Math.SQRT2, Math.sqrt(3), Math.sqrt(6)][i],
        0,
      );
    case "sqrt":
      return Math.sqrt(approximate(a.value));
    case "sum":
      return a.terms.reduce((s, v) => s + approximate(v), 0);
    case "product":
      return a.factors.reduce((s, v) => s * approximate(v), 1);
    case "quotient":
      return approximate(a.top) / approximate(a.bottom);
    case "symbol":
      throw new MathError(
        "OUTSIDE_SUPPORTED_DOMAIN",
        "Simbol ekspresi tidak dapat dikonversi menjadi koordinat.",
      );
  }
}
export function latex(a: Exact): string {
  switch (a.kind) {
    case "field": {
      let result = "";
      a.c.forEach((c, i) => {
        if (c.n === 0n) return;
        const negative = c.n < 0n,
          abs = rational(negative ? -c.n : c.n, c.d);
        const coefficient = abs.d === 1n ? String(abs.n) : `\\frac{${abs.n}}{${abs.d}}`;
        const term =
          i === 0 ? coefficient : `${abs.n === abs.d ? "" : coefficient}\\sqrt{${[1, 2, 3, 6][i]}}`;
        result += `${negative ? "-" : result ? "+" : ""}${term}`;
      });
      return result || "0";
    }
    case "sqrt":
      return `\\sqrt{${latex(a.value)}}`;
    case "sum":
      return a.terms.map(latex).join("+").replace(/\+-/g, "-");
    case "product":
      return a.factors
        .map((v) =>
          v.kind === "sum" || (v.kind === "field" && v.c.filter((c) => c.n !== 0n).length > 1)
            ? `\\left(${latex(v)}\\right)`
            : latex(v),
        )
        .join("\\,");
    case "quotient":
      return `\\frac{${latex(a.top)}}{${latex(a.bottom)}}`;
    case "symbol":
      return /^[a-zA-Z]$/.test(a.name) ? a.name : "\\text{simbol}";
  }
}
export function plain(a: Exact): string {
  let text = latex(a);
  for (let pass = 0; pass < 8; pass++)
    text = text
      .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1/$2)")
      .replace(/\\sqrt\{([^{}]*)\}/g, "√($1)");
  return text.replace(/\\left|\\right|\\,/g, "");
}
