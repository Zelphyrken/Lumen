import { it, expect } from "vitest";
import { calculate } from "./orchestration/calculate";
import { applyPreset } from "./commands/presets";
import { newProject } from "../domain/project";
import { key, integer } from "../domain/arithmetic/exact";
it("keeps face source IDs in their original order after reflection", () => {
  const p = newProject();
  p.activeModule = "M03";
  p.transforms = [{ id: "ref", label: "Refleksi", enabled: true, kind: "reflection", axis: "X" }];
  const result = calculate(p, 3, { kind: "face", objectId: "object-1", index: 0 });
  expect(result.formula).toBe("n=(P_{3}-P_{1})\\times(P_{2}-P_{1})");
  expect(result.visual.points.map((point) => point.label)).toEqual(["P1", "P3", "P2"]);
  expect(result.contextNotice).toContain("P1 → P3 → P2");
});
it("projects direct camera coordinates onto an explicitly embedded world plane", () => {
  const p = applyPreset({ ...newProject(), activeModule: "M06" }, "M06", "perspective"),
    result = calculate(p, 1, null);
  expect(result.visual.projection?.map(key)).toEqual(
    [integer(1), integer(2), integer(-2)].map(key),
  );
  expect(result.visual.points.find((point) => point.id === "P2")?.value.map(key)).toEqual(
    [2, 4, -4].map((v) => key(integer(v))),
  );
  expect(result.output && Array.isArray(result.output) && result.output.map(key)).toEqual(
    [integer(1), integer(2)].map(key),
  );
});
it("uses selected world vertices for M01 and rejects incompatible single-vertex surface inference", () => {
  const p = newProject(),
    selection = { kind: "vertex" as const, objectId: "object-1", index: 0 },
    result = calculate(p, 1, selection);
  expect(result.visual.points.find((point) => point.id === "P2")?.value.map(key)).toEqual(
    [-1, -1, -1].map((v) => key(integer(v))),
  );
  p.activeModule = "M03";
  expect(calculate(p, 2, selection).contextNotice).toContain("Satu vertex");
});
