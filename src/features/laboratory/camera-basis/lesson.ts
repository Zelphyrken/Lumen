import { scalar, latex } from "../../../domain/arithmetic/exact";
import {
  vector,
  tupleLatex,
  vlatex,
  mlatex,
  vsub,
  vadd,
  dot,
} from "../../../domain/linear-algebra/operations";
import { cameraBasis, worldToCamera } from "../../../domain/camera/camera";
import {
  trace,
  lessonBase,
  type ModuleInfo,
  type LessonContext,
} from "../../../domain/calculation/trace";
export const info: ModuleInfo = {
  id: "M05",
  name: "Basis Kamera",
  subtitle: "Week 10–11",
  objective: "Bangun basis ortonormal kamera dan ubah koordinat dunia menjadi koordinat kamera.",
  definition:
    "Basis ortonormal memungkinkan koordinat relatif dihitung menggunakan dot product. Depth pembelajaran positif ke depan.",
  formula: "F=G-E,\\quad R=F\\times b,\\quad U=R\\times F",
  source: "PDF hlm. 239–249 (basis); konstruksi kamera merupakan penerapan PRD §18",
  legend: [
    {
      id: "E",
      symbol: "E",
      meaning: "Posisi learning camera",
      source: "Input kamera",
      geometry: "E",
    },
    { id: "G", symbol: "G", meaning: "Target kamera", source: "Input target", geometry: "G" },
    { id: "f", symbol: "f", meaning: "Forward satuan", source: "normalisasi G − E", geometry: "f" },
    { id: "r", symbol: "r", meaning: "Right satuan", source: "normalisasi F × b", geometry: "r" },
    {
      id: "uc",
      symbol: "u_c",
      meaning: "True up satuan; berbeda dari reference up",
      source: "normalisasi R × F",
      geometry: "uc",
    },
  ],
};
export function calculate(context: LessonContext) {
  const result = lessonBase(info, context),
    { step, steps } = trace(info.id, info.source),
    camera = context.project.camera;
  const eye = vector(camera.eye.map((v) => scalar(v))),
    target = vector(camera.target.map((v) => scalar(v))),
    up = vector(camera.up.map((v) => scalar(v))),
    basis = cameraBasis(eye, target, up),
    relative = vsub(context.point, eye),
    output = worldToCamera(context.point, eye, basis.matrix);
  step(
    "Identifikasi kamera",
    `E=${tupleLatex(eye)},\\quad G=${tupleLatex(target)},\\quad b=${tupleLatex(up)}`,
    "Learning camera memiliki input eksak. Navigation camera hanya mengatur sudut tampilan.",
    { group: "input", targets: ["E", "G", "b"] },
  );
  step("Forward", `F=G-E=${vlatex(basis.forward)}`, "Arah pandang menuju target.", {
    partial: basis.forward,
    targets: ["f"],
    transition: "vector",
  });
  step(
    "Forward satuan",
    `f=\\frac{F}{\\|F\\|}=${vlatex(basis.f)}`,
    "Normalisasi tanpa pembulatan.",
    { partial: basis.f, targets: ["f"] },
  );
  step(
    "Right",
    `R=F\\times b=${vlatex(basis.right)},\\quad r=${vlatex(basis.r)}`,
    "Cross product memberi arah kanan sesuai konvensi Lumen.",
    { partial: basis.r, targets: ["r"], transition: "vector" },
  );
  step(
    "True up",
    `U=R\\times F=${vlatex(basis.trueUp)},\\quad u_c=${vlatex(basis.u)}`,
    "Reference up adalah arah bantu; true up berada pada basis ortonormal.",
    { partial: basis.u, targets: ["uc"], transition: "vector" },
  );
  step(
    "Pemeriksaan basis",
    `r\\cdot u_c=${latex(dot(basis.r, basis.u))},\\quad r\\cdot f=${latex(dot(basis.r, basis.f))},\\quad u_c\\cdot f=${latex(dot(basis.u, basis.f))}`,
    "Ketiga arah saling tegak lurus dan panjangnya satu. Determinan −1 diperbolehkan oleh depth positif ke depan.",
  );
  step(
    "Matriks koordinat",
    `M_{\\mathrm{cam}}=Q^T=${mlatex(basis.matrix)}`,
    "Baris matriks adalah arah right, true up, dan forward.",
  );
  step(
    "Posisi relatif",
    `x_{\\mathrm{rel}}=x-E=${vlatex(relative)}`,
    "Geser titik ke pusat kamera. World-to-camera secara keseluruhan adalah afin.",
    { partial: relative, targets: ["relative"] },
  );
  for (let i = 0; i < 3; i++)
    step(
      `Koordinat kamera ${i + 1}`,
      `(x_{\\mathrm{cam}})_{${i + 1}}=${basis.matrix[i].map((v, j) => `(${latex(v)})(${latex(relative[j])})`).join("+")}=${latex(output[i])}`,
      "Ambil dot product posisi relatif dengan satu arah basis.",
      { partial: output[i], targets: [["r", "uc", "f"][i]] },
    );
  step(
    "Hasil perubahan koordinat",
    `x_{\\mathrm{cam}}=${vlatex(output)}`,
    "Koordinat ketiga positif berarti titik berada di depan kamera pembelajaran.",
    { partial: output },
  );
  result.output = output;
  result.finalEquation = `x_{\\mathrm{cam}}=${vlatex(output)}`;
  result.steps = steps;
  result.interpretation =
    "Orbit dan pan navigation camera tidak mengubah basis matematika. Konvensi depth positif diadaptasi ke −Z lokal Three.js.";
  result.visual.points.push({ id: "E", value: eye }, { id: "G", value: target });
  result.visual.arrows = [
    { id: "f", label: "f · forward", from: eye, to: vadd(eye, basis.f), role: "z" },
    { id: "r", label: "r · right", from: eye, to: vadd(eye, basis.r), role: "x" },
    { id: "uc", label: "u_c · true up", from: eye, to: vadd(eye, basis.u), role: "y" },
    { id: "b", label: "b · reference up", from: eye, to: vadd(eye, up), role: "u" },
    { id: "relative", label: "x − E · posisi relatif", from: eye, to: context.point, role: "view" },
  ];
  return result;
}
