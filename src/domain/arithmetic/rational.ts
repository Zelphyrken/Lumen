import { MathError } from "../validation/errors";
export interface Rational {
  readonly n: bigint;
  readonly d: bigint;
}
export function gcd(a: bigint, b: bigint): bigint {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a;
}
export function rational(n: bigint | number, d: bigint | number = 1n): Rational {
  if (
    (typeof n === "number" && !Number.isSafeInteger(n)) ||
    (typeof d === "number" && !Number.isSafeInteger(d))
  )
    throw new MathError(
      "INVALID_INPUT",
      "Bilangan eksak harus berupa integer aman atau BigInt. Gunakan token teks untuk nilai besar.",
    );
  n = BigInt(n);
  d = BigInt(d);
  if (d === 0n)
    throw new MathError(
      "DIVISION_BY_ZERO",
      "Penyebut tidak boleh nol. Gunakan pecahan dengan penyebut bukan nol.",
    );
  if (n.toString().length + d.toString().length > 4096)
    throw new MathError(
      "COMPUTATION_LIMIT",
      "Bilangan melampaui batas 4096 digit. Sederhanakan input atau kurangi transformasi.",
    );
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d);
  return Object.freeze({ n: n / g, d: d / g });
}
export const radd = (a: Rational, b: Rational) => rational(a.n * b.d + b.n * a.d, a.d * b.d);
export const rneg = (a: Rational) => rational(-a.n, a.d);
export const rsub = (a: Rational, b: Rational) => radd(a, rneg(b));
export const rmul = (a: Rational, b: Rational) => rational(a.n * b.n, a.d * b.d);
export const rdiv = (a: Rational, b: Rational) => rational(a.n * b.d, a.d * b.n);
export const rsign = (a: Rational): -1 | 0 | 1 => (a.n === 0n ? 0 : a.n < 0n ? -1 : 1);
export const rtext = (a: Rational) => (a.d === 1n ? String(a.n) : `${a.n}/${a.d}`);
export function parseRational(text: string, limit = 100, maxDenominator = 1000): Rational {
  if (text.length > 96 || !/^[+-]?\d+(?:\/[+-]?\d+)?$/.test(text.trim()))
    throw new MathError(
      "INVALID_INPUT",
      "Gunakan bilangan bulat atau pecahan, misalnya -3 atau 1/2.",
    );
  const [n, d = "1"] = text.trim().split("/");
  if (BigInt(d) === 0n) return rational(BigInt(n), 0n);
  if ((BigInt(d) < 0n ? -BigInt(d) : BigInt(d)) > BigInt(maxDenominator))
    throw new MathError("INVALID_INPUT", `Penyebut input maksimum ${maxDenominator}.`);
  const value = rational(BigInt(n), BigInt(d));
  if (value.n > BigInt(limit) * value.d || value.n < -BigInt(limit) * value.d)
    throw new MathError("INVALID_INPUT", `Nilai harus antara -${limit} dan ${limit}.`);
  return value;
}
/** Exact decimal token conversion for external models, never float reconstruction. */
export function parseDecimalToken(text: string): Rational {
  if (text.length > 96)
    throw new MathError("COMPUTATION_LIMIT", "Token koordinat terlalu panjang.");
  const match = /^([+-]?)(\d+)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(text);
  if (!match) throw new MathError("INVALID_INPUT", `Koordinat OBJ tidak valid: ${text}`);
  const exponent = Number(match[4] ?? 0) - (match[3]?.length ?? 0);
  if (Math.abs(exponent) > 64)
    throw new MathError("COMPUTATION_LIMIT", "Eksponen koordinat OBJ maksimum 64.");
  const n = BigInt(`${match[1]}${match[2]}${match[3] ?? ""}`);
  return exponent >= 0
    ? rational(n * 10n ** BigInt(exponent))
    : rational(n, 10n ** BigInt(-exponent));
}
