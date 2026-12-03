import { latex, multiply, add, ZERO } from "../../../domain/arithmetic/exact";
import {
  mlatex,
  vlatex,
  tupleLatex,
  zeroVector,
  origin,
} from "../../../domain/linear-algebra/operations";
import { compose, applyAffine } from "../../../domain/transformations/transforms";
import {
  trace,
  lessonBase,
  type ModuleInfo,
  type LessonContext,
} from "../../../domain/calculation/trace";
export const info: ModuleInfo = {
  id: "M02",
  name: "Transformasi",
  subtitle: "Week 11–12",
  objective: "Telusuri perkalian matriks per elemen dan hubungkan hasilnya dengan perubahan objek.",
  definition:
    "Transformasi linier T(x)=Ax mempertahankan penjumlahan dan perkalian skalar. Translasi bukan nol adalah afin.",
  formula: "T(x)=Ax+t,\\qquad T_2(T_1(x))=A_2A_1x+A_2t_1+t_2",
  source: "PDF hlm. 259–271 dan 276–288; preset 3D mengikuti PRD §15",
  legend: [
    {
      id: "A",
      symbol: "A",
      meaning: "Matriks komposit; operasi paling kanan diterapkan dahulu",
      source: "Transform stack",
    },
    {
      id: "x",
      symbol: "x",
      meaning: "Titik input dalam bentuk kolom",
      source: "Titik P₂ atau vertex terpilih",
      geometry: "P2",
    },
    {
      id: "result",
      symbol: "P'_i",
      meaning: "Titik hasil transformasi",
      source: "Engine eksak",
      geometry: "result",
    },
    {
      id: "t",
      symbol: "t",
      meaning: "Translasi komposit (afin jika bukan nol)",
      source: "Transform stack",
    },
  ],
};
export function calculate(context: LessonContext) {
  const result = lessonBase(info, context),
    { step, steps } = trace(info.id, info.source),
    { a, t } = compose(context.project.transforms),
    x = context.point,
    output = applyAffine({ a, t }, x);
  step(
    "Identifikasi ordo",
    `A\\in\\mathbb R^{3\\times3},\\quad x\\in\\mathbb R^{3\\times1}`,
    "Tiga kolom matriks sesuai dengan tiga komponen vektor input.",
    { group: "input", targets: ["P2"] },
  );
  step(
    "Substitusi nilai",
    `Ax=${mlatex(a)}${vlatex(x)}`,
    "Setiap komponen hasil berasal dari satu baris matriks dikalikan vektor input.",
    { group: "formula" },
  );
  for (let i = 0; i < 3; i++) {
    const products = a[i].map((v, j) => multiply(v, x[j]));
    for (let j = 0; j < 3; j++)
      step(
        `Baris ${i + 1} · perkalian ${j + 1}`,
        `a_{${i + 1}${j + 1}}x_${j + 1}=(${latex(a[i][j])})\\times(${latex(x[j])})=${latex(products[j])}`,
        `Ambil elemen baris ${i + 1}, kolom ${j + 1} dan komponen input ${j + 1}.`,
        {
          group: `row-${i}`,
          operands: [`a.${i}.${j}`, `x.${j}`],
          targets: [context.targetId, ["X", "Y", "Z"][i]],
          partial: products[j],
        },
      );
    step(
      `Jumlahkan baris ${i + 1}`,
      `(Ax)_{${i + 1}}=${products.map((v) => `(${latex(v)})`).join("+")}=${latex(add(...products))}`,
      "Jumlahkan seluruh hasil perkalian dalam satu baris.",
      { group: `row-${i}`, partial: add(...products), targets: ["result", ["X", "Y", "Z"][i]] },
    );
  }
  step(
    "Susun hasil",
    `P'=Ax${zeroVector(t) ? "" : "+t"}=${vlatex(output)}`,
    zeroVector(t)
      ? "Matriks singular tetap valid sebagai transformasi linier; invers tidak diperlukan."
      : `Tambahkan translasi komposit t=${tupleLatex(t)}. Karena t bukan nol, pemetaan ini bersifat afin.`,
    {
      group: "result",
      partial: output,
      transition: "transform",
      targets: ["result", "displacement"],
    },
  );
  step(
    "Interpretasi geometris",
    `${tupleLatex(x)}\\mapsto${tupleLatex(output)}`,
    "Identitas vertex tetap sama sebelum dan sesudah transformasi. Urutan eksekusi stack adalah dari atas ke bawah.",
    { group: "interpretation", transition: "transform", targets: ["result"] },
  );
  result.output = output;
  result.visual.inputComponentPath = [origin, [x[0], ZERO, ZERO], [x[0], x[1], ZERO], x];
  result.visual.componentPath = [
    origin,
    [output[0], ZERO, ZERO],
    [output[0], output[1], ZERO],
    output,
  ];
  result.finalEquation = `P'=${vlatex(output)}`;
  result.steps = steps;
  result.interpretation = zeroVector(t)
    ? "Transformasi linier terhadap titik asal. Urutan komposisi umumnya memengaruhi hasil."
    : "Transformasi afin: translasi bukan nol menyebabkan T(0) ≠ 0.";
  result.visual.points.push({ id: "result", value: output });
  result.visual.arrows.push({
    id: "displacement",
    label: "Perpindahan P → P′",
    from: x,
    to: output,
    role: "v",
  });
  return result;
}
