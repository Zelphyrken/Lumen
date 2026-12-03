import { scalar, latex, plain, isZero, ZERO } from "../../../domain/arithmetic/exact";
import {
  vsub,
  vadd,
  scale,
  norm,
  normalize,
  origin,
  vlatex,
  tupleLatex,
  type Vec3,
} from "../../../domain/linear-algebra/operations";
import {
  trace,
  lessonBase,
  type ModuleInfo,
  type LessonContext,
} from "../../../domain/calculation/trace";
export const info: ModuleInfo = {
  id: "M01",
  name: "Titik & Vektor",
  subtitle: "Representasi",
  objective: "Memahami posisi, perpindahan, panjang, dan arah vektor dalam ruang tiga dimensi.",
  definition: "Titik menyatakan lokasi; vektor menyatakan arah dan besar perpindahan.",
  formula: "v=P_2-P_1,\\quad \\|v\\|=\\sqrt{v_1^2+v_2^2+v_3^2}",
  source: "PDF hlm. 214–216; preset PRD §14 merupakan adaptasi 3D",
  legend: [
    {
      id: "P1",
      symbol: "P_1",
      meaning: "Titik awal",
      source: "Input titik atau vertex terpilih",
      geometry: "P1",
    },
    { id: "P2", symbol: "P_2", meaning: "Titik akhir", source: "Input titik", geometry: "P2" },
    {
      id: "v",
      symbol: "v",
      meaning: "Vektor hasil",
      source: "Operasi eksak atas input",
      geometry: "v",
    },
    { id: "k", symbol: "k", meaning: "Skalar pengali", source: "Input skalar" },
  ],
};
export function calculate(context: LessonContext) {
  const result = lessonBase(info, context),
    { step, steps } = trace(info.id, info.source),
    [p, q] = context.points,
    operation = context.project.vectorOperation;
  const k = scalar(context.project.scalar),
    v: Vec3 =
      operation === "addition" ? vadd(p, q) : operation === "scalar" ? scale(q, k) : vsub(q, p);
  step(
    "Identifikasi masukan",
    `P_1=${tupleLatex(p)},\\quad P_2=${tupleLatex(q)}`,
    "Koordinat menunjukkan posisi terhadap titik asal dunia.",
    { group: "input", targets: ["P1", "P2", "position"] },
  );
  step(
    "Pilih operasi",
    operation === "addition"
      ? "v=P_1+P_2"
      : operation === "scalar"
        ? `v=${latex(k)}P_2`
        : "v=P_2-P_1",
    "Pengurangan titik menghasilkan vektor perpindahan. Penjumlahan memakai komponen sebagai vektor posisi.",
    { group: "formula" },
  );
  for (let i = 0; i < 3; i++)
    step(
      `Komponen ${["X", "Y", "Z"][i]}`,
      `v_{${i + 1}}=${operation === "scalar" ? `${latex(k)}\\times(${latex(q[i])})` : `(${latex(operation === "addition" ? p[i] : q[i])})${operation === "addition" ? "+" : "-"}(${latex(operation === "addition" ? q[i] : p[i])})`}=${latex(v[i])}`,
      "Hitung komponen pada sumbu yang sama.",
      { partial: v[i], operands: [`P1.${i}`, `P2.${i}`], targets: ["v", ["X", "Y", "Z"][i]] },
    );
  const length = norm(v);
  step("Susun vektor", `v=${vlatex(v)}`, "Susun ketiga komponen menjadi satu vektor kolom.", {
    partial: v,
    targets: ["v"],
    transition: "vector",
  });
  step(
    "Panjang vektor",
    `\\|v\\|=\\sqrt{${v.map((x) => `(${latex(x)})^2`).join("+")}}=${latex(length)}`,
    "Norma adalah panjang geometris, selalu tidak negatif.",
    { partial: length },
  );
  if (isZero(length)) {
    step(
      "Vektor nol",
      "v=(0,0,0)",
      "Panjang nol: vektor satuan dan sudut tidak terdefinisi. Ubah salah satu komponen.",
    );
    result.interpretation =
      "Vektor nol ditampilkan sebagai titik. Tidak ada arah atau vektor satuan yang unik.";
  } else {
    const unit = normalize(v);
    step(
      "Normalisasi",
      `\\hat v=\\frac{v}{\\|v\\|}=${vlatex(unit)}`,
      "Bagi tiap komponen dengan panjang untuk memperoleh vektor satuan.",
      { partial: unit, targets: ["unit"], transition: "vector" },
    );
    step(
      "Periksa hasil",
      `\\|\\hat v\\|^2=${latex(norm(unit))}^2=1`,
      "Panjang vektor satuan adalah satu; arahnya sama dengan vektor asal.",
    );
    result.visual.arrows.push({
      id: "unit",
      label: "v̂ · vektor satuan",
      from: origin,
      to: unit,
      role: "normal",
    });
    result.interpretation = `Vektor (${v.map(plain).join(", ")}) mempunyai panjang ${plain(length)}. Normalisasi mempertahankan arah.`;
  }
  const start = operation === "displacement" ? p : origin;
  result.visual.componentPath = [
    start,
    vadd(start, [v[0], ZERO, ZERO]),
    vadd(start, [v[0], v[1], ZERO]),
    vadd(start, v),
  ];
  result.visual.arrows.push({
    id: "position",
    label: "OP₂ · vektor posisi",
    from: origin,
    to: q,
    role: "u",
  });
  result.visual.arrows.push({
    id: "v",
    label: "v · hasil",
    from: start,
    to: vadd(start, v),
    role: "v",
  });
  if (operation === "addition")
    result.visual.arrows.push(
      { id: "u", label: "u", from: origin, to: p, role: "u" },
      { id: "second", label: "v · head-to-tail", from: p, to: v, role: "normal" },
    );
  result.output = v;
  result.finalEquation = `v=${vlatex(v)},\\quad \\|v\\|=${latex(length)}`;
  result.steps = steps;
  return result;
}
