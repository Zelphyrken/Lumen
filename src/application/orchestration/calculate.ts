import { scalar, fromRational } from "../../domain/arithmetic/exact";
import { rational } from "../../domain/arithmetic/rational";
import { vector, type Vec3 } from "../../domain/linear-algebra/operations";
import { compose, applyAffine } from "../../domain/transformations/transforms";
import { lessonBase, type LessonContext, type LessonResult } from "../../domain/calculation/trace";
import type { Project } from "../../domain/project";
import { MathError, messageOf } from "../../domain/validation/errors";
import * as m01 from "../../features/laboratory/points-vectors/lesson";
import * as m02 from "../../features/laboratory/transformation/lesson";
import * as m03 from "../../features/laboratory/cross-product/lesson";
import * as m04 from "../../features/laboratory/dot-product/lesson";
import * as m05 from "../../features/laboratory/camera-basis/lesson";
import * as m06 from "../../features/laboratory/projection/lesson";
export const modules = [m01, m02, m03, m04, m05, m06];
export type Selection = {
  kind: "object" | "vertex" | "edge" | "face";
  objectId: string;
  index: number;
} | null;
export function sourceVector(values: readonly string[]): Vec3 {
  return vector(
    values.map((value) => {
      const [n, d = "1"] = value.split("/");
      return fromRational(rational(BigInt(n), BigInt(d)));
    }),
  );
}
export function calculate(project: Project, revision: number, selection: Selection): LessonResult {
  const module = modules.find((m) => m.info.id === project.activeModule)!;
  const directPerspective =
    project.activeModule === "M06" &&
    project.projection.kind === "perspective" &&
    project.projection.space === "world";
  let context: LessonContext = {
    project,
    revision,
    point: vector(project.points[1].map((v) => scalar(v))),
    points: project.points.map((p) => vector(p.map((v) => scalar(v)))) as unknown as readonly [
      Vec3,
      Vec3,
      Vec3,
    ],
    targetId: "P2",
  };
  try {
    if (selection) {
      const mesh = project.objects.find((o) => o.id === selection.objectId);
      if (
        mesh &&
        selection.kind === "vertex" &&
        mesh.vertices[selection.index] &&
        !directPerspective
      )
        context = {
          ...context,
          point:
            project.activeModule === "M02"
              ? sourceVector(mesh.vertices[selection.index])
              : applyAffine(
                  compose(project.transforms),
                  sourceVector(mesh.vertices[selection.index]),
                ),
          targetId: `${mesh.id}.P${selection.index + 1}`,
        };
      if (selection.kind === "vertex" && project.activeModule === "M01")
        context = { ...context, points: [context.points[0], context.point, context.points[2]] };
      if (mesh && selection.kind === "face" && mesh.faces[selection.index]) {
        const affine = compose(project.transforms);
        context = {
          ...context,
          points: mesh.faces[selection.index].map((i) =>
            applyAffine(affine, sourceVector(mesh.vertices[i])),
          ) as unknown as readonly [Vec3, Vec3, Vec3],
        };
      }
    }
    const result = module.calculate(context);
    if (selection) {
      const mesh = project.objects.find((object) => object.id === selection.objectId);
      if (
        mesh &&
        selection.kind === "face" &&
        mesh.faces[selection.index] &&
        ["M03", "M04"].includes(project.activeModule)
      ) {
        const face = mesh.faces[selection.index];
        const replaceRoles = (text: string) =>
          text
            .replace(/P₁/g, `P${face[0] + 1}`)
            .replace(/P₂/g, `P${face[1] + 1}`)
            .replace(/P₃/g, `P${face[2] + 1}`);
        result.contextNotice = `${mesh.name} · F${selection.index + 1} · urutan ${face.map((i) => `P${i + 1}`).join(" → ")}. Koordinat setelah transformasi digunakan.`;
        result.visual.points = result.visual.points.map((point) => {
          const local = ["P1", "P2", "P3"].indexOf(point.id);
          return local < 0
            ? point
            : { ...point, id: `${mesh.id}.P${face[local] + 1}`, label: `P${face[local] + 1}` };
        });
        result.visual.arrows = result.visual.arrows.map((arrow) => ({
          ...arrow,
          label: replaceRoles(arrow.label),
        }));
        result.legend = result.legend.map((symbol) => ({
          ...symbol,
          meaning: replaceRoles(symbol.meaning),
        }));
        if (project.activeModule === "M03")
          result.formula = `n=(P_{${face[1] + 1}}-P_{${face[0] + 1}})\\times(P_{${face[2] + 1}}-P_{${face[0] + 1}})`;
      } else if (mesh && selection.kind === "vertex") {
        result.contextNotice = directPerspective
          ? "Perspektif langsung menggunakan P₂ latihan sebagai koordinat kamera. Pilih Dunia melalui M05 untuk memproyeksikan vertex objek."
          : ["M03", "M04"].includes(project.activeModule)
            ? "Satu vertex tidak menentukan permukaan. Perhitungan memakai tiga titik latihan; pilih face untuk menganalisis permukaan objek."
            : `${mesh.name} · P${selection.index + 1} menjadi titik masukan perhitungan.`;
      } else if (["M03", "M04"].includes(project.activeModule))
        result.contextNotice =
          "Perhitungan menggunakan tiga titik latihan. Pilih face untuk memakai geometri objek.";
    }
    if (selection?.kind === "vertex" && !directPerspective)
      result.visual.points = result.visual.points.map((p) =>
        p.id === "P2" ? { ...p, value: context.point, label: `P${selection.index + 1}` } : p,
      );
    return Object.freeze({ ...result, steps: Object.freeze([...result.steps]) });
  } catch (error) {
    return {
      ...lessonBase(module.info, context),
      validity: {
        kind: "undefined",
        code: error instanceof MathError ? error.code : "INVALID_INPUT",
        message: messageOf(error),
      },
      steps: [
        {
          id: "error",
          index: 0,
          group: "validation",
          title: "Periksa kondisi matematika",
          explanation: messageOf(error),
          rule: "Validasi domain",
          before: "",
          after: module.info.formula,
          operands: [],
          targets: [],
          partial: null,
          transition: "highlight",
          duration: 3000,
          prerequisites: [],
          source: module.info.source,
        },
      ],
    };
  }
}
