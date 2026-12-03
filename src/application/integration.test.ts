import { describe, it, expect, beforeEach } from "vitest";
import { newProject } from "../domain/project";
import { calculate, modules } from "./orchestration/calculate";
import { applyPreset } from "./commands/presets";
import { useStore } from "./commands/store";
import { key, integer, fraction } from "../domain/arithmetic/exact";
import { deserializeProject, serializeProject } from "../infrastructure/persistence/project";
import { parseOBJ } from "../infrastructure/import/obj";
describe("Learning and revision integration", () => {
  beforeEach(() => useStore.getState().replace(newProject(), null));
  it("provides exactly six modules and all primary presets are valid", () => {
    expect(modules.map((m) => m.info.id)).toEqual(["M01", "M02", "M03", "M04", "M05", "M06"]);
    for (const m of modules) {
      const p = applyPreset({ ...newProject(), activeModule: m.info.id }, m.info.id);
      const result = calculate(p, 17, null);
      expect(result.validity).toEqual({ kind: "valid" });
      expect(result.revision).toBe(17);
      expect(result.steps.length).toBeGreaterThan(5);
      expect(result.steps.every((s, i) => s.index === i && s.after.length > 0)).toBe(true);
    }
  });
  it("M02 generates 16 steps with partial values from actual operations", () => {
    const result = calculate(applyPreset({ ...newProject(), activeModule: "M02" }, "M02"), 1, null);
    expect(result.steps).toHaveLength(16);
    expect((result.output as readonly unknown[]).length).toBe(3);
    expect(result.finalEquation).toContain("4\\\\6\\\\3");
  });
  it("does not let an invalid camera break independent modules", () => {
    const p = newProject();
    p.camera.target = p.camera.eye;
    expect(calculate(p, 1, null).validity.kind).toBe("valid");
    p.activeModule = "M05";
    expect(calculate(p, 2, null).validity.kind).toBe("undefined");
    p.activeModule = "M03";
    expect(calculate(applyPreset(p, "M03"), 3, null).validity.kind).toBe("valid");
  });
  it("undo/redo cancels playback and preserves document history", () => {
    const s = useStore.getState();
    s.commit((p) => ({ ...p, scalar: "3" }));
    useStore.setState({ playing: true, step: 4 });
    s.undo();
    expect(useStore.getState().project.scalar).toBe("2");
    expect(useStore.getState().playing).toBe(false);
    expect(useStore.getState().step).toBe(0);
    s.redo();
    expect(useStore.getState().project.scalar).toBe("3");
  });
  it("rejects invalid commands before altering previous valid state", () => {
    const p = useStore.getState().project;
    expect(() =>
      useStore
        .getState()
        .commit((t) => ({ ...t, points: [["1/0", "0", "0"], t.points[1], t.points[2]] })),
    ).toThrow();
    expect(useStore.getState().project).toBe(p);
  });
});
describe("Persistence and import boundaries", () => {
  it("round-trips source fractions and reconstructs derived results", () => {
    const p = applyPreset({ ...newProject(), activeModule: "M04" }, "M04", "fraction"),
      opened = deserializeProject(serializeProject(p));
    expect(opened).toEqual(p);
    const result = calculate(opened, 1, null);
    expect(key(result.output as ReturnType<typeof integer>)).toBe(key(fraction(4, 5)));
  });
  it.each(["{}", "null", '{"schemaVersion":99}', "<script>oops</script>"])(
    "rejects malformed project %s",
    (text) => expect(() => deserializeProject(text)).toThrow(),
  );
  it("imports decimals as source rationals, negative/slash indices and concave polygons", () => {
    const mesh = parseOBJ(
      "v 0 0 0\nv 2 0 0\nv 1 0.5 0\nv 2 2 0\nv 0 2 0\nf -5/1/1 -4/2/1 -3/3/1 -2/4/1 -1/5/1",
      "concave",
      "test",
    );
    expect(mesh.vertices[2][1]).toBe("1/2");
    expect(mesh.faces).toHaveLength(3);
  });
  it.each([
    "v NaN 0 0",
    "v 0 0 0\nf 1 2 3",
    "v 0 0 0\nv 1 1 0\nv 0 1 0\nv 1 0 0\nf 1 2 3 4",
    "v 0 0 0\nv 1 0 0\nv 0 1 0\nv 1 1 1\nf 1 2 3 4",
  ])("rejects malformed/non-planar/self-intersecting OBJ", (text) =>
    expect(() => parseOBJ(text, "bad", "bad")).toThrow(),
  );
});
