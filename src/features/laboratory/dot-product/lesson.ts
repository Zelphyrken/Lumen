import { scalar, latex, sign } from "../../../domain/arithmetic/exact";
import {
  vector,
  vsub,
  dot,
  tupleLatex,
  vlatex,
  vadd,
  origin,
} from "../../../domain/linear-algebra/operations";
import { faceData, lighting, facing } from "../../../domain/lighting/lighting";
import {
  trace,
  lessonBase,
  type ModuleInfo,
  type LessonContext,
} from "../../../domain/calculation/trace";
export const info: ModuleInfo = {
  id: "M04",
  name: "Dot Product",
  subtitle: "Week 9",
  objective: "Hubungkan hasil kali titik, arah normal, dan faktor pencahayaan diffuse.",
  definition:
    "Hasil kali titik adalah skalar. Untuk vektor bukan nol, tandanya menunjukkan hubungan sudut.",
  formula: "u\\cdot v=\\sum_{i=1}^3u_iv_i,\\quad D=\\max(0,\\hat n\\cdot\\hat l)",
  source: "PDF hlm. 5 (jadwal Week 9); teori dot product; penerapan grafika PRD §17",
  legend: [
    {
      id: "n",
      symbol: "\\hat n",
      meaning: "Normal satuan permukaan",
      source: "Cross product sisi",
      geometry: "n",
    },
    {
      id: "l",
      symbol: "l",
      meaning: "Arah dari permukaan menuju cahaya",
      source: "Directional input atau L − C",
      geometry: "l",
    },
    {
      id: "C",
      symbol: "C",
      meaning: "Centroid segitiga",
      source: "(P₁ + P₂ + P₃)/3",
      geometry: "C",
    },
    {
      id: "D",
      symbol: "D",
      meaning: "Faktor diffuse, bukan brightness piksel",
      source: "max(0, raw dot)",
    },
  ],
};
export function calculate(context: LessonContext) {
  const result = lessonBase(info, context),
    { step, steps } = trace(info.id, info.source),
    face = faceData(context.points),
    light = vector(context.project.light.value.map((v) => scalar(v))),
    direction = context.project.light.kind === "point" ? vsub(light, face.center) : light;
  const data = lighting(face.normal, direction),
    eye = vector(context.project.camera.eye.map((v) => scalar(v))),
    target = vector(context.project.camera.target.map((v) => scalar(v))),
    orientation = facing(
      face.normal,
      face.center,
      eye,
      vsub(target, eye),
      context.project.projection.kind,
    );
  const p = dot(context.points[0], context.points[1]);
  step(
    "Dot product dua vektor posisi",
    `P_1\\cdot P_2=${context.points[0].map((v, i) => `(${latex(v)})(${latex(context.points[1][i])})`).join("+")}=${latex(p)}`,
    "Dot product tidak ternormalisasi tetap sah. Dot nol hanya berarti sudut siku-siku jika kedua vektor bukan nol.",
    { partial: p, targets: ["P1", "P2"] },
  );
  step(
    "Normal permukaan",
    `n=${vlatex(face.normal)},\\quad\\hat n=${vlatex(face.unit!)}`,
    "Normal berasal dari urutan vertex, bukan arah kamera navigasi.",
    { targets: ["n"] },
  );
  step(
    "Arah cahaya",
    context.project.light.kind === "point"
      ? `C=${tupleLatex(face.center)},\\quad l=L-C=${vlatex(direction)}`
      : `l=${vlatex(direction)}`,
    "Konvensi arah cahaya adalah dari permukaan menuju sumber cahaya.",
    { partial: direction, targets: ["l"] },
  );
  step(
    "Normalisasi cahaya",
    `\\hat l=${vlatex(data.unitLight)}`,
    "Normalisasi memisahkan arah dari panjang vektor.",
  );
  step(
    "Substitusi dot product",
    `\\hat n\\cdot\\hat l=${face.unit!.map((v, i) => `(${latex(v)})(${latex(data.unitLight[i])})`).join("+")}`,
    "Kalikan komponen pada sumbu yang sama, lalu jumlahkan.",
    { targets: ["n", "l"] },
  );
  step(
    "Raw dot product",
    `\\hat n\\cdot\\hat l=${latex(data.raw)}`,
    sign(data.raw) < 0
      ? "Nilai negatif tetap ditampilkan: normal membelakangi cahaya."
      : "Nilai ini menyatakan hubungan arah antara normal dan cahaya.",
    { partial: data.raw },
  );
  step(
    "Faktor diffuse",
    `D=\\max(0,${latex(data.raw)})=${latex(data.diffuse)}`,
    "Diffuse dibatasi nol. Nilai ini bukan persentase energi cahaya fisik atau brightness akhir piksel.",
    { partial: data.diffuse },
  );
  step(
    "Intensitas model",
    `I=\\frac15+\\frac45D=${latex(data.intensity)}`,
    "Ambient 1/5 dan koefisien diffuse 4/5 adalah parameter visual aplikasi.",
    { partial: data.intensity },
  );
  step(
    "Orientasi terhadap kamera",
    orientation.raw
      ? `n\\cdot q=${latex(orientation.raw)}`
      : "\\text{Arah pandang tidak terdefinisi}",
    `${orientation.label}. Orientasi berbeda dari occlusion, clipping, dan status rendered.`,
    { targets: ["n", "view"] },
  );
  result.output = data.diffuse;
  result.finalEquation = `D=${latex(data.diffuse)},\\quad I=${latex(data.intensity)}`;
  result.steps = steps;
  result.interpretation =
    "Mathematical Lighting memakai faktor diffuse engine per face. Facing tidak menjamin permukaan terlihat.";
  result.visual.triangle = context.points;
  result.visual.points.push({ id: "C", value: face.center });
  result.visual.arrows = [
    { id: "n", label: "n̂", from: face.center, to: vadd(face.center, face.unit!), role: "normal" },
    {
      id: "l",
      label: "l̂ · menuju cahaya",
      from: face.center,
      to: vadd(face.center, data.unitLight),
      role: "light",
    },
    {
      id: "view",
      label: "q · arah pandang",
      from: face.center,
      to: vadd(face.center, orientation.view),
      role: "view",
    },
    { id: "u", label: "u · vektor posisi P₁", from: origin, to: context.points[0], role: "u" },
  ];
  return result;
}
