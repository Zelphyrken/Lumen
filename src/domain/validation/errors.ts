export type ErrorCode =
  | "ZERO_VECTOR"
  | "DIVISION_BY_ZERO"
  | "INVALID_DIMENSION"
  | "INVALID_MATRIX"
  | "DEGENERATE_GEOMETRY"
  | "INVALID_CAMERA"
  | "PARALLEL_UP_VECTOR"
  | "OUTSIDE_SUPPORTED_DOMAIN"
  | "COMPUTATION_LIMIT"
  | "INVALID_INPUT";
export class MathError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "MathError";
  }
}
export function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Operasi gagal. Periksa masukan dan coba kembali.";
}
