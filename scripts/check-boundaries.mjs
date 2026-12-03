import fs from "node:fs";
import path from "node:path";
const files = [];
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.tsx?$/.test(file) && !file.endsWith(".test.ts")) files.push(path.resolve(file));
  }
}
walk("src");
const graph = new Map(),
  errors = [];
for (const file of files) {
  const text = fs.readFileSync(file, "utf8"),
    imports = [...text.matchAll(/(?:from\s+|import\s*\()(["'])([^"']+)\1/g)].map(
      (match) => match[2],
    );
  if (
    file.includes(`${path.sep}domain${path.sep}`) &&
    imports.some((name) => /^(react|three|gsap|@tauri-apps)/.test(name))
  )
    errors.push(`Forbidden domain dependency: ${file}`);
  graph.set(
    file,
    imports
      .filter((name) => name.startsWith("."))
      .map((name) =>
        [
          path.resolve(path.dirname(file), name + ".ts"),
          path.resolve(path.dirname(file), name + ".tsx"),
        ].find((candidate) => fs.existsSync(candidate)),
      )
      .filter(Boolean),
  );
}
const visiting = new Set(),
  visited = new Set();
function visit(file, stack = []) {
  if (visiting.has(file)) {
    errors.push(
      `Import cycle: ${[...stack, file].map((file) => path.relative(process.cwd(), file)).join(" -> ")}`,
    );
    return;
  }
  if (visited.has(file)) return;
  visiting.add(file);
  for (const dependency of graph.get(file) || []) visit(dependency, [...stack, file]);
  visiting.delete(file);
  visited.add(file);
}
for (const file of graph.keys()) visit(file);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(
  `Checked ${files.length} source modules: no relative import cycles or forbidden domain framework dependencies.`,
);
