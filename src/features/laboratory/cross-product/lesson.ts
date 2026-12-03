import { latex } from "../../../domain/arithmetic/exact";
import { vlatex, tupleLatex, norm, dot, vadd } from "../../../domain/linear-algebra/operations";
import { faceData } from "../../../domain/lighting/lighting";
import {
  trace,
  lessonBase,
  type ModuleInfo,
  type LessonContext,
} from "../../../domain/calculation/trace";
export const info: ModuleInfo = {
  id: "M03",
  name: "Cross Product",
  subtitle: "Week 10",
  objective: "Bangun normal permukaan dari dua sisi segitiga dan buktikan ketegaklurusannya.",
  definition:
    "Hasil kali silang menghasilkan vektor yang tegak lurus kedua operand. Urutan operand menentukan orientasi.",
  formula: "n=(P_2-P_1)\\times(P_3-P_1)",
  source: "PDF hlm. 5 (jadwal Week 10); teori cross product standar; PRD §16",
  legend: [
    {
      id: "u",
      symbol: "u",
      meaning: "Sisi pertama: P₂ − P₁",
      source: "Urutan vertex face atau titik latihan",
      geometry: "u",
    },
    {
      id: "v",
      symbol: "v",
      meaning: "Sisi kedua: P₃ − P₁",
      source: "Urutan vertex face atau titik latihan",
      geometry: "v",
    },
    {
      id: "n",
      symbol: "n",
      meaning: "Normal mengikuti urutan vertex",
      source: "u × v",
      geometry: "n",
    },
    {
      id: "unit",
      symbol: "\\hat n",
      meaning: "Normal dengan panjang satu",
      source: "Normalisasi n",
      geometry: "unit",
    },
  ],
};
export function calculate(context: LessonContext) {
  const result = lessonBase(info, context),
    { step, steps } = trace(info.id, info.source),
    [p, q, r] = context.points,
    { u, v, normal: n, unit, degenerate } = faceData(context.points);
  step(
    "Vektor sisi pertama",
    `u=${tupleLatex(q)}-${tupleLatex(p)}=${vlatex(u)}`,
    "Kurangkan titik pangkal yang sama dari titik kedua.",
    { partial: u, targets: ["u", "P1", "P2"] },
  );
  step(
    "Vektor sisi kedua",
    `v=${tupleLatex(r)}-${tupleLatex(p)}=${vlatex(v)}`,
    "Kedua vektor sisi membentuk bidang segitiga.",
    { partial: v, targets: ["v", "P3"] },
  );
  step(
    "Rumus cross product",
    `n=\\begin{vmatrix}i&j&k\\\\${u.map(latex).join("&")}\\\\${v.map(latex).join("&")}\\end{vmatrix}`,
    "Gunakan urutan u × v dan aturan tangan kanan. Urutan vertex tidak ditukar otomatis.",
  );
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3,
      k = (i + 2) % 3;
    step(
      `Komponen normal ${["X", "Y", "Z"][i]}`,
      `n_${i + 1}=(${latex(u[j])})(${latex(v[k])})-(${latex(u[k])})(${latex(v[j])})=${latex(n[i])}`,
      "Hitung selisih dua perkalian sesuai ekspansi determinan.",
      { partial: n[i], targets: ["n"] },
    );
  }
  step(
    "Normal permukaan",
    `n=${vlatex(n)}`,
    "Normal matematis mengikuti winding akademis, terpisah dari normal untuk shading renderer.",
    { partial: n, transition: "vector", targets: ["n"] },
  );
  step(
    "Panjang normal",
    `\\|n\\|=${latex(norm(n))}`,
    "Luas segitiga adalah setengah panjang cross product.",
  );
  if (degenerate) {
    step(
      "Segitiga degeneratif",
      "n=(0,0,0)",
      "Titik segaris atau berimpit. Tidak ada normal satuan yang unik; titik dan garis tetap valid.",
    );
    result.validity = {
      kind: "undefined",
      code: "DEGENERATE_GEOMETRY",
      message: "Segitiga degeneratif: normal satuan tidak terdefinisi.",
    };
  } else if (unit)
    step(
      "Normalisasi",
      `\\hat n=\\frac{n}{\\|n\\|}=${vlatex(unit)}`,
      "Bagi normal dengan panjangnya untuk memperoleh arah satuan.",
      { partial: unit, targets: ["unit"], transition: "vector" },
    );
  step(
    "Pemeriksaan orthogonality",
    `n\\cdot u=${latex(dot(n, u))},\\quad n\\cdot v=${latex(dot(n, v))}`,
    degenerate
      ? "Hasil dot nol tidak menentukan arah normal ketika n sendiri nol."
      : "Normal bukan nol dan tegak lurus kedua sisi.",
    { targets: ["u", "v", "n"] },
  );
  result.output = n;
  result.finalEquation = `n=${vlatex(n)}`;
  result.steps = steps;
  result.interpretation = degenerate
    ? "Tiga titik tidak membentuk permukaan yang memiliki normal unik."
    : "Normal tegak lurus kedua sisi. Membalik urutan operand membalik arah normal.";
  result.visual.triangle = context.points;
  result.visual.arrows = [
    { id: "u", label: "u = P₂ − P₁", from: p, to: q, role: "u" },
    { id: "v", label: "v = P₃ − P₁", from: p, to: r, role: "v" },
  ];
  if (!degenerate)
    result.visual.arrows.push({
      id: "n",
      label: "n · normal dari P₁",
      from: p,
      to: vadd(p, n),
      role: "normal",
    });
  if (unit)
    result.visual.arrows.push({
      id: "unit",
      label: "n̂ · normal satuan",
      from: p,
      to: vadd(p, unit),
      role: "x",
    });
  return result;
}
