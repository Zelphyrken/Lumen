import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
const local = process.platform === "win32" ? ".venv/Scripts/python.exe" : ".venv/bin/python";
const python = process.env.LUMEN_PYTHON || (existsSync(local) ? local : "python");
const result = spawnSync(python, ["scripts/generate-reference.py"], { stdio: "inherit" });
if (result.error) {
  console.error("Python/SymPy belum tersedia. Ikuti README untuk menyiapkan reference oracle.");
  process.exit(1);
}
if (result.status !== 0) process.exit(result.status ?? 1);
const test = spawnSync(
  process.platform === "win32" ? "pnpm.cmd" : "pnpm",
  ["exec", "vitest", "run", "src/domain/reference.test.ts"],
  { stdio: "inherit", shell: process.platform === "win32" },
);
process.exit(test.status ?? 1);
