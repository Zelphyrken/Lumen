import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const destination = "docs/licenses";
fs.mkdirSync(destination, { recursive: true });
const pnpm = spawnSync(
  process.platform === "win32" ? "pnpm.cmd" : "pnpm",
  ["licenses", "list", "--prod", "--json"],
  { encoding: "utf8", shell: process.platform === "win32" },
);
if (pnpm.status !== 0) throw new Error(pnpm.stderr);
const npm = Object.values(JSON.parse(pnpm.stdout)).flat();
const cargo = spawnSync(
  process.env.LUMEN_CARGO || "cargo",
  [
    "metadata",
    "--manifest-path",
    "src-tauri/Cargo.toml",
    "--locked",
    "--offline",
    "--format-version",
    "1",
    "--filter-platform",
    "x86_64-pc-windows-msvc",
  ],
  { encoding: "utf8", maxBuffer: 30 * 1024 * 1024 },
);
if (cargo.status !== 0) throw new Error(cargo.stderr);
const metadata = JSON.parse(cargo.stdout),
  used = new Set(metadata.resolve.nodes.map((node) => node.id)),
  rust = metadata.packages.filter((p) => used.has(p.id) && p.name !== "lumen");
const inventory = [
  ...npm.map((p) => ({
    ecosystem: "npm",
    name: p.name,
    version: p.versions.join(","),
    license: p.license,
    homepage: p.homepage ?? null,
  })),
  ...rust.map((p) => ({
    ecosystem: "cargo",
    name: p.name,
    version: p.version,
    license: p.license,
    homepage: p.homepage ?? p.repository ?? null,
  })),
];
let notices =
  "LUMEN — THIRD-PARTY NOTICES\nGenerated from installed production npm dependencies and Windows Cargo resolution.\nPackage names, versions, upstream license declarations, and unmodified available license texts follow.\n\n";
for (const p of [
  ...npm.map((p) => ({
    name: p.name,
    version: p.versions.join(","),
    license: p.license,
    root: p.paths[0],
  })),
  ...rust.map((p) => ({
    name: p.name,
    version: p.version,
    license: p.license,
    root: path.dirname(p.manifest_path),
  })),
]) {
  notices += `\n${"=".repeat(72)}\n${p.name} ${p.version}\nDeclared license: ${p.license ?? "See upstream package"}\n`;
  const files = fs
    .readdirSync(p.root, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() && /^(license|licence|copying|notice|ofl|unlicense)/i.test(entry.name),
    );
  for (const file of files)
    notices += `\n--- ${file.name} ---\n${fs.readFileSync(path.join(p.root, file.name), "utf8")}\n`;
}
fs.writeFileSync(`${destination}/inventory.json`, JSON.stringify(inventory, null, 2) + "\n");
fs.writeFileSync(`${destination}/THIRD_PARTY_LICENSES.txt`, notices);
console.log(`Recorded ${npm.length} npm packages and ${rust.length} Cargo packages.`);
