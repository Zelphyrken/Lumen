import { scalar, latex, sign, ZERO, integer } from "../../../domain/arithmetic/exact";
import {
  vector,
  vlatex,
  tupleLatex,
  scale,
  vadd,
  origin,
  type Vec3,
} from "../../../domain/linear-algebra/operations";
import { cameraBasis, worldToCamera, projection, perspective } from "../../../domain/camera/camera";
import {
  trace,
  lessonBase,
  type ModuleInfo,
  type LessonContext,
} from "../../../domain/calculation/trace";
export const info: ModuleInfo = {
  id: "M06",
  name: "Proyeksi",
  subtitle: "Week 12",
  objective:
    "Bandingkan pemetaan ortografis dan perspektif serta pengaruh kedalaman terhadap hasil.",
  definition:
    "Proyeksi ortografis adalah linier. Pembagian oleh kedalaman membuat perspektif tidak linier biasa.",
  formula:
    "(x,y,z)\\mapsto(x,y),\\qquad (x_c,y_c,z_c)\\mapsto\\left(\\frac{dx_c}{z_c},\\frac{dy_c}{z_c}\\right)",
  source: "PDF hlm. 280 (proyeksi linier); perspektif merupakan penerapan PRD §19",
  legend: [
    {
      id: "x",
      symbol: "x",
      meaning: "Titik dunia",
      source: "Titik P₂ atau vertex terpilih",
      geometry: "P2",
    },
    {
      id: "xc",
      symbol: "x_{\\mathrm{cam}}",
      meaning: "Koordinat dalam basis kamera, depth positif",
      source: "M05",
    },
    {
      id: "d",
      symbol: "d",
      meaning: "Jarak bidang proyeksi, harus positif",
      source: "Input proyeksi",
    },
    {
      id: "result",
      symbol: "P'",
      meaning: "Koordinat bidang proyeksi; bukan piksel",
      source: "Pemetaan eksak",
      geometry: "projection",
    },
  ],
};
export function calculate(context: LessonContext) {
  const result = lessonBase(info, context),
    { step, steps } = trace(info.id, info.source),
    settings = context.project.projection,
    camera = context.project.camera,
    d = scalar(settings.distance);
  let point = context.point,
    eye: Vec3 = origin,
    basis: ReturnType<typeof cameraBasis> | null = null;
  const directPerspective = settings.space === "world" && settings.kind === "perspective";
  step(
    directPerspective ? "Koordinat kamera langsung" : "Titik dunia",
    `x=${vlatex(point)}`,
    directPerspective
      ? "Masukan langsung memakai koordinat kamera: depth positif ke depan. Hasil bidang proyeksi bukan piksel."
      : "Koordinat awal berada pada ruang dunia; hasil bidang proyeksi tidak memiliki satuan piksel.",
    { group: "input" },
  );
  if (settings.space === "camera") {
    eye = vector(camera.eye.map((v) => scalar(v)));
    basis = cameraBasis(
      eye,
      vector(camera.target.map((v) => scalar(v))),
      vector(camera.up.map((v) => scalar(v))),
    );
    point = worldToCamera(point, eye, basis.matrix);
    step(
      "Dunia ke kamera",
      `x_{\\mathrm{cam}}=M_{\\mathrm{cam}}(x-E)=${vlatex(point)}`,
      "Menggunakan basis M05 dengan depth positif ke depan.",
      { partial: point },
    );
  }
  const output = projection(point, settings.kind, settings.plane, d);
  if (directPerspective) {
    const target: Vec3 = [ZERO, ZERO, integer(-1)],
      up: Vec3 = [ZERO, integer(1), ZERO];
    basis = cameraBasis(origin, target, up);
    result.visual.camera = { eye: origin, target, up };
    result.contextNotice =
      "Input perspektif langsung: kamera di O dengan arah depan −Z dunia; depth kamera tetap positif. Pilih Dunia melalui M05 untuk menggunakan learning camera project.";
  }
  let projected = vector([output[0], output[1], settings.kind === "perspective" ? d : ZERO]);
  if (settings.kind === "orthographic") {
    const indices = settings.plane === "XY" ? [0, 1] : settings.plane === "XZ" ? [0, 2] : [1, 2];
    const rows = indices.map((i) => [0, 1, 2].map((j) => (i === j ? 1 : 0)).join("&")).join("\\\\");
    step(
      "Matriks proyeksi",
      `A_{\\mathrm{proj}}=\\begin{bmatrix}${rows}\\end{bmatrix}`,
      `Bidang ${settings.plane} mempertahankan komponen ${settings.plane[0]} dan ${settings.plane[1]}. Kodomainnya R².`,
    );
    for (let i = 0; i < 2; i++)
      step(
        `Koordinat bidang ${i + 1}`,
        `p_${i + 1}=${latex(output[i])}`,
        "Komponen yang tegak lurus bidang tidak memengaruhi koordinat ini.",
        { partial: output[i], targets: ["projection"] },
      );
    const components = [ZERO, ZERO, ZERO];
    indices.forEach((index, i) => (components[index] = output[i]));
    projected = vector(components);
    step(
      "Bidang di ruang 3D",
      `P'_{\\mathrm{plane}}=${vlatex(projected)}`,
      "Representasi 3D pada bidang berbeda dari pemetaan dengan kodomain R².",
    );
  } else {
    step(
      "Periksa kedalaman",
      `z_c=${latex(point[2])},\\quad d=${latex(d)}`,
      sign(point[2]) < 0
        ? "Titik di belakang kamera: hasil aljabar tersedia, tetapi titik ini tidak dipaksa tampil di depan kamera."
        : "Kedalaman bukan nol dan d positif; pembagian sah.",
    );
    for (let i = 0; i < 2; i++)
      step(
        `Pembagian perspektif ${i + 1}`,
        `${i === 0 ? "x" : "y"}_p=\\frac{(${latex(d)})(${latex(point[i])})}{${latex(point[2])}}=${latex(output[i])}`,
        "Kalikan koordinat lateral dengan jarak bidang, lalu bagi dengan kedalaman.",
        { partial: output[i], targets: ["projection"] },
      );
    const doubled = perspective(scale(point, integer(2)), d),
      twice = output.map((v) => scale(vector([v, ZERO, ZERO]), integer(2))[0]);
    step(
      "Perspektif tidak linier",
      `T(2x)=${tupleLatex(doubled)},\\quad 2T(x)=${tupleLatex(twice)}`,
      "Secara umum T(2x) ≠ 2T(x). Contoh PRD: x=(2,4,2), d=1 memberi (1,2) dibanding (2,4). Tidak sama dengan transformasi linier biasa.",
    );
  }
  step(
    "Hasil pada bidang",
    `P'=${vlatex(output)}`,
    "Pemetaan layar menambahkan skala dan pusat viewport. Nilai piksel tidak dicampur ke hasil eksak.",
    { partial: output, transition: "projection", targets: ["projection"] },
  );
  result.output = output;
  result.finalEquation = `P'=${vlatex(output)}`;
  result.steps = steps;
  result.interpretation =
    settings.kind === "orthographic"
      ? `Proyeksi linier ke ${settings.plane}; koordinat bidang berbeda dari koordinat piksel.`
      : "Perspektif tidak linier biasa. Titik di belakang kamera dan clipping diperlakukan terpisah dari hasil aljabar.";
  const toWorld = (value: Vec3): Vec3 =>
    basis
      ? vadd(
          eye,
          vadd(vadd(scale(basis.r, value[0]), scale(basis.u, value[1])), scale(basis.f, value[2])),
        )
      : value;
  const axis = (index: number): Vec3 => vector([0, 1, 2].map((i) => integer(i === index ? 1 : 0)));
  const indices =
    settings.kind === "perspective" || settings.plane === "XY"
      ? [0, 1, 2]
      : settings.plane === "XZ"
        ? [0, 2, 1]
        : [1, 2, 0];
  const directions = basis ? [basis.r, basis.u, basis.f] : [axis(0), axis(1), axis(2)];
  const worldProjected = toWorld(projected);
  const worldSource = directPerspective ? toWorld(point) : context.point;
  if (directPerspective)
    result.visual.points = result.visual.points.map((p) =>
      p.id === "P2" ? { ...p, value: worldSource } : p,
    );
  result.visual.projection = worldProjected;
  result.visual.plane = settings.plane;
  result.visual.points.push({ id: "projection", value: worldProjected });
  result.visual.projectionPlane = {
    origin: settings.kind === "perspective" ? toWorld(vector([ZERO, ZERO, d])) : eye,
    right: directions[indices[0]],
    up: directions[indices[1]],
    normal: directions[indices[2]],
  };
  if (settings.kind === "orthographic" || sign(point[2]) > 0)
    result.visual.rays =
      settings.kind === "perspective"
        ? [
            { from: eye, to: worldSource },
            { from: worldSource, to: worldProjected },
          ]
        : [{ from: context.point, to: worldProjected }];
  if (settings.kind === "perspective" && sign(point[2]) < 0) {
    result.visual.projection = undefined;
    result.visual.points = result.visual.points.filter((p) => p.id !== "projection");
  }
  return result;
}
