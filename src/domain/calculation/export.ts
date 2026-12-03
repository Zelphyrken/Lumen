import type { LessonResult } from "./trace";
/** Text rendering of controlled engine notation, not a mathematical evaluator. */
export function readableEquation(tex: string): string {
  let text = tex;
  for (let i = 0; i < 8; i++)
    text = text
      .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1)/($2)")
      .replace(/\\sqrt\{([^{}]*)\}/g, "√($1)")
      .replace(/\\(?:mathrm|text)\{([^{}]*)\}/g, "$1");
  return text
    .replace(/\\begin\{(?:bmatrix|vmatrix)\}/g, "[ ")
    .replace(/\\end\{(?:bmatrix|vmatrix)\}/g, " ]")
    .replace(/\\\\/g, "; ")
    .replace(/&/g, ", ")
    .replace(/\\times/g, " × ")
    .replace(/\\cdot/g, " · ")
    .replace(/\\mapsto/g, " → ")
    .replace(/\\hat\s*([a-z])/g, "$1̂")
    .replace(/\\left|\\right|\\quad|\\,/g, " ")
    .replace(/_\{([^{}]*)\}/g, "_$1")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
export function calculationText(result: LessonResult): string {
  return `${result.module} · ${result.operation}\n\n${result.steps.map((step) => `${step.index + 1}. ${step.title}\n${readableEquation(step.after)}\n${step.explanation}`).join("\n\n")}\n\n${result.interpretation}\nSumber: ${result.source}`;
}
