import type { Exact } from "../arithmetic/exact";
import type { Vec3 } from "../linear-algebra/operations";
import type { ModuleId, Project } from "../project";
export interface SymbolDefinition {
  id: string;
  symbol: string;
  meaning: string;
  source: string;
  geometry?: string;
}
export interface CalculationStep {
  id: string;
  index: number;
  group: string;
  title: string;
  explanation: string;
  rule: string;
  before: string;
  after: string;
  operands: readonly string[];
  targets: readonly string[];
  partial: Exact | readonly Exact[] | null;
  transition: "highlight" | "vector" | "transform" | "projection";
  duration: number;
  prerequisites: readonly string[];
  source: string;
}
export interface Arrow {
  id: string;
  label: string;
  from: Vec3;
  to: Vec3;
  role: "u" | "v" | "normal" | "light" | "view" | "x" | "y" | "z";
}
export interface LessonResult {
  id: string;
  revision: number;
  module: ModuleId;
  operation: string;
  inputSnapshot: Project;
  output: Exact | readonly Exact[] | null;
  finalEquation: string;
  formula?: string;
  contextNotice?: string;
  steps: readonly CalculationStep[];
  legend: readonly SymbolDefinition[];
  source: string;
  interpretation: string;
  validity: { kind: "valid" } | { kind: "undefined"; code: string; message: string };
  visual: {
    arrows: Arrow[];
    points: { id: string; label?: string; value: Vec3 }[];
    triangle?: readonly [Vec3, Vec3, Vec3];
    projection?: Vec3;
    rays?: { from: Vec3; to: Vec3 }[];
    projectionPlane?: { origin: Vec3; right: Vec3; up: Vec3; normal: Vec3 };
    camera?: { eye: Vec3; target: Vec3; up: Vec3 };
    componentPath?: Vec3[];
    inputComponentPath?: Vec3[];
    plane?: "XY" | "XZ" | "YZ";
  };
}
export interface LessonContext {
  project: Project;
  revision: number;
  point: Vec3;
  points: readonly [Vec3, Vec3, Vec3];
  targetId: string;
}
export interface ModuleInfo {
  id: ModuleId;
  name: string;
  subtitle: string;
  objective: string;
  definition: string;
  formula: string;
  source: string;
  legend: SymbolDefinition[];
}
export function trace(module: ModuleId, source: string) {
  const steps: CalculationStep[] = [];
  function step(
    title: string,
    after: string,
    explanation: string,
    options: Partial<
      Omit<CalculationStep, "id" | "index" | "title" | "after" | "explanation">
    > = {},
  ) {
    const index = steps.length;
    steps.push(
      Object.freeze({
        id: `${module}-step-${index + 1}`,
        index,
        group: "calcul",
        title,
        after,
        explanation,
        rule: title,
        before: steps[index - 1]?.after ?? "",
        operands: [],
        targets: ["P2"],
        partial: null,
        transition: "highlight",
        duration: 2200,
        prerequisites: index ? [steps[index - 1].id] : [],
        source,
        ...options,
      }),
    );
  }
  return { steps, step };
}
export function lessonBase(info: ModuleInfo, context: LessonContext): LessonResult {
  return {
    id: `${info.id}-revision-${context.revision}`,
    revision: context.revision,
    module: info.id,
    operation: info.name,
    inputSnapshot: context.project,
    output: null,
    finalEquation: "",
    steps: [],
    legend: info.legend,
    source: info.source,
    interpretation: info.objective,
    validity: { kind: "valid" },
    visual: {
      arrows: [],
      points: ["M02", "M05", "M06"].includes(info.id)
        ? [{ id: "P2", value: context.point }]
        : context.points.map((value, i) => ({ id: `P${i + 1}`, value })),
    },
  };
}
