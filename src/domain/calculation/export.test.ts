import { it, expect } from "vitest";
import { calculationText, readableEquation } from "./export";
import { calculate } from "../../application/orchestration/calculate";
import { applyPreset } from "../../application/commands/presets";
import { newProject } from "../project";
it("exports readable fractions, roots, matrices and each calculation step from the snapshot", () => {
  expect(readableEquation("\\frac{1}{2}+\\sqrt{13}")).toBe("(1)/(2)+√(13)");
  expect(readableEquation("\\begin{bmatrix}1&2\\\\3&4\\end{bmatrix}")).toBe("[ 1, 2; 3, 4 ]");
  const result = calculate(applyPreset({ ...newProject(), activeModule: "M02" }, "M02"), 1, null);
  const text = calculationText(result);
  for (const step of result.steps) expect(text).toContain(`${step.index + 1}. ${step.title}`);
  expect(text).toContain("Sumber:");
});
it("does not treat unsafe JavaScript numbers as exact integers", async () => {
  const { rational } = await import("../arithmetic/rational");
  expect(() => rational(Number.MAX_SAFE_INTEGER + 1)).toThrow();
  expect(() => rational(1, 0.5)).toThrow();
});
