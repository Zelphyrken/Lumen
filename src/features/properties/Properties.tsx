import { ArrowUp, ArrowDown, Trash2, Plus, PanelRightClose, RefreshCw } from "lucide-react";
import { useStore } from "../../application/commands/store";
import { latex } from "../../domain/arithmetic/exact";
import { applyPreset } from "../../application/commands/presets";
import {
  compose,
  transformAffine,
  type Transform,
  type Axis,
} from "../../domain/transformations/transforms";
import { mlatex, vlatex } from "../../domain/linear-algebra/operations";
import { meshEdges } from "../../domain/geometry/meshes";
import { sourceVector } from "../../application/orchestration/calculate";
import { IconButton, RationalInput, VectorInput, Equation } from "../../ui/controls";
import { MatrixEditor } from "../matrix-editor/MatrixEditor";
import { ProjectionPreview } from "../../visualization/ProjectionPreview";
import type { Exact } from "../../domain/arithmetic/exact";
import s from "../../ui/Workbench.module.css";
function TransformEditor({
  item,
  index,
  highlighted,
}: {
  item: Transform;
  index: number;
  highlighted: readonly string[];
}) {
  const stack = useStore((t) => t.project.transforms),
    commit = useStore((t) => t.commit);
  const edit = (patch: Partial<Transform>) =>
    commit((p) => ({
      ...p,
      transforms: p.transforms.map((t) =>
        t.id === item.id ? ({ ...t, ...patch } as Transform) : t,
      ),
    }));
  const reorder = (direction: number) =>
    commit((p) => {
      const next = [...p.transforms];
      [next[index], next[index + direction]] = [next[index + direction], next[index]];
      return { ...p, transforms: next };
    });
  return (
    <div className={s.stackItem}>
      <div className={s.stackHeader}>
        <input
          type="checkbox"
          aria-label={`Aktifkan ${item.label}`}
          checked={item.enabled}
          onChange={(e) => edit({ enabled: e.target.checked })}
        />
        <span>
          {index + 1}. {item.label}
        </span>
        <IconButton
          label={`Naikkan ${item.label}`}
          disabled={index === 0}
          onClick={() => reorder(-1)}
        >
          <ArrowUp />
        </IconButton>
        <IconButton
          label={`Turunkan ${item.label}`}
          disabled={index === stack.length - 1}
          onClick={() => reorder(1)}
        >
          <ArrowDown />
        </IconButton>
        <IconButton
          label={`Hapus ${item.label}`}
          onClick={() =>
            commit((p) => ({ ...p, transforms: p.transforms.filter((t) => t.id !== item.id) }))
          }
        >
          <Trash2 />
        </IconButton>
      </div>
      {item.kind === "matrix" && (
        <>
          <MatrixEditor
            cells={item.cells}
            highlighted={
              item.enabled && stack.filter((t) => t.enabled).length === 1 ? highlighted : []
            }
            onCommit={(cells) => edit({ cells })}
          />
          <p className={s.hint}>Matriks 3 × 3 · bilangan bulat / pecahan</p>
        </>
      )}
      {item.kind === "rotation" && (
        <div className={s.propertyRow}>
          <label>Sumbu / sudut</label>
          <select
            aria-label="Sumbu rotasi"
            value={item.axis}
            onChange={(e) => edit({ axis: e.target.value as Axis })}
          >
            {["X", "Y", "Z"].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <select
            aria-label="Sudut rotasi"
            value={item.angle}
            onChange={(e) => edit({ angle: Number(e.target.value) })}
          >
            {[0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330, 360].map(
              (a) => (
                <option key={a} value={a}>
                  {a}°
                </option>
              ),
            )}
          </select>
        </div>
      )}
      {(item.kind === "scale" || item.kind === "translation") && (
        <VectorInput
          label={item.kind === "scale" ? "Skala" : "Translasi"}
          value={item.values}
          limit={item.kind === "scale" ? 10 : 100}
          onCommit={(values) => edit({ values })}
        />
      )}
      {item.kind === "reflection" && (
        <div className={s.propertyRow}>
          <label htmlFor={`reflection-${item.id}`}>Bidang refleksi</label>
          <select
            id={`reflection-${item.id}`}
            value={item.axis}
            onChange={(e) => edit({ axis: e.target.value as Axis })}
          >
            <option value="X">YZ</option>
            <option value="Y">XZ</option>
            <option value="Z">XY</option>
          </select>
        </div>
      )}
      {item.kind === "shear" && (
        <>
          <div className={s.propertyRow}>
            <label>Sumbu / referensi</label>
            <select
              aria-label="Sumbu tujuan shear"
              value={item.target}
              onChange={(e) => edit({ target: e.target.value as Axis })}
            >
              {["X", "Y", "Z"]
                .filter((a) => a !== item.reference)
                .map((a) => (
                  <option key={a}>{a}</option>
                ))}
            </select>
            <select
              aria-label="Sumbu referensi shear"
              value={item.reference}
              onChange={(e) => edit({ reference: e.target.value as Axis })}
            >
              {["X", "Y", "Z"]
                .filter((a) => a !== item.target)
                .map((a) => (
                  <option key={a}>{a}</option>
                ))}
            </select>
          </div>
          <RationalInput
            label="Faktor shear"
            value={item.factor}
            limit={10}
            onCommit={(factor) => edit({ factor })}
          />
        </>
      )}
      <details>
        <summary>Hasil setelah operasi {index + 1}</summary>
        <Equation tex={`A=${mlatex(compose(stack.slice(0, index + 1)).a)}`} />
      </details>
    </div>
  );
}
export function Properties({
  onCollapse,
  activeOperands,
  symbol,
  onSymbol,
  projectionOutput,
}: {
  onCollapse: () => void;
  activeOperands: readonly string[];
  symbol: string | null;
  onSymbol: (value: string) => void;
  projectionOutput: readonly Exact[] | null;
}) {
  const project = useStore((t) => t.project),
    commit = useStore((t) => t.commit),
    selection = useStore((t) => t.selection),
    select = useStore((t) => t.select),
    module = project.activeModule;
  const highlighted = module === "M02" ? [...activeOperands, ...(symbol ? [symbol] : [])] : [];
  const object = project.objects.find((o) => o.id === selection?.objectId),
    affine = compose(project.transforms);
  const inputPoint =
    selection?.kind === "vertex" && object ? object.vertices[selection.index] : project.points[1];
  const inputVector = sourceVector(inputPoint);
  const apply = (variant = "primary") => {
    select(null);
    commit((p) => applyPreset(p, module, variant));
    useStore.setState((state) => ({ inputEpoch: state.inputEpoch + 1, draftErrors: {} }));
  };
  function addTransform(kind: string) {
    const common = {
      id: crypto.randomUUID(),
      label: {
        matrix: "Matriks custom",
        rotation: "Rotasi",
        scale: "Dilatasi",
        reflection: "Refleksi",
        shear: "Shear",
        translation: "Translasi",
      }[kind]!,
      enabled: true,
    };
    let next: Transform;
    switch (kind) {
      case "rotation":
        next = { ...common, kind, axis: "Z", angle: 90 };
        break;
      case "scale":
        next = { ...common, kind, values: ["2", "2", "2"] };
        break;
      case "reflection":
        next = { ...common, kind, axis: "X" };
        break;
      case "shear":
        next = { ...common, kind, target: "X", reference: "Y", factor: "1" };
        break;
      case "translation":
        next = { ...common, kind, values: ["2", "0", "0"] };
        break;
      default:
        next = {
          ...common,
          kind: "matrix",
          cells: [
            ["1", "0", "0"],
            ["0", "1", "0"],
            ["0", "0", "1"],
          ],
        };
    }
    transformAffine(next);
    commit((p) => ({ ...p, transforms: [...p.transforms, next] }));
  }
  return (
    <aside
      className={s.sidebar}
      style={{ width: useStore((t) => t.preferences.rightWidth) }}
      aria-label="Properti"
    >
      <div className={s.sidebarHeader}>
        <span>Properti</span>
        <IconButton label="Tutup panel properti" onClick={onCollapse}>
          <PanelRightClose />
        </IconButton>
      </div>
      <div className={s.section}>
        <div className={s.sectionTitle}>Preset pembelajaran</div>
        <button className={`${s.secondary} ${s.fullWidth}`} onClick={() => apply()}>
          <RefreshCw size={14} />
          Terapkan contoh kelas
        </button>
        {module === "M03" && (
          <button className={s.fullWidth} onClick={() => apply("degenerate")}>
            Contoh segitiga degeneratif
          </button>
        )}
        {module === "M04" && (
          <div className={s.inlineActions}>
            <button onClick={() => apply("fraction")}>Diffuse 4/5</button>
            <button onClick={() => apply("negative")}>Arah berlawanan</button>
          </div>
        )}
        {module === "M06" && (
          <div className={s.inlineActions}>
            <button onClick={() => apply("perspective")}>Contoh perspektif</button>
            <button onClick={() => apply("nonlinear")}>Bukti nonlinier</button>
          </div>
        )}
      </div>
      <details className={s.section} open={module !== "M02"}>
        <summary>Input titik latihan</summary>
        {project.points.map((value, i) =>
          ["M02", "M05", "M06"].includes(module) && i !== 1 ? null : (
            <VectorInput
              key={i}
              label={`P${i + 1}`}
              value={value}
              onCommit={(next) => {
                select(null);
                commit((p) => ({
                  ...p,
                  points: p.points.map((v, j) => (i === j ? next : v)) as typeof p.points,
                }));
              }}
            />
          ),
        )}
        <p className={s.hint}>
          Input diterapkan saat Enter atau keluar dari sel. Esc membatalkan draft.
        </p>
        {module === "M01" && (
          <>
            <div className={s.propertyRow}>
              <label htmlFor="vector-operation">Operasi vektor</label>
              <select
                id="vector-operation"
                value={project.vectorOperation}
                onChange={(e) =>
                  commit((p) => ({
                    ...p,
                    vectorOperation: e.target.value as typeof p.vectorOperation,
                  }))
                }
              >
                <option value="displacement">P₂ − P₁</option>
                <option value="addition">P₁ + P₂</option>
                <option value="scalar">k · P₂</option>
              </select>
            </div>
            {project.vectorOperation === "scalar" && (
              <RationalInput
                label="Skalar k"
                value={project.scalar}
                onCommit={(scalar) => commit((p) => ({ ...p, scalar }))}
              />
            )}
          </>
        )}
        {module === "M03" && (
          <button
            className={s.fullWidth}
            onClick={() => {
              select(null);
              commit((p) => ({ ...p, points: [p.points[0], p.points[2], p.points[1]] }));
            }}
          >
            Balik urutan P₂ dan P₃
          </button>
        )}
      </details>
      {module === "M02" && (
        <details className={s.section} open>
          <summary>Transform stack</summary>
          <p className={s.hint}>Dieksekusi dari atas ke bawah · pivot O</p>
          <p className={s.hint}>
            Vektor masukan x · {selection?.kind === "vertex" ? `P${selection.index + 1}` : "P₂"}
          </p>
          <div className={s.vector} role="group" aria-label="Komponen vektor masukan">
            {inputPoint.map((value, i) => (
              <button
                key={i}
                className={s.operand}
                data-highlighted={highlighted.includes(`x.${i}`)}
                aria-pressed={symbol === `x.${i}`}
                aria-label={`Komponen x${i + 1}: ${value}`}
                onClick={() => onSymbol(`x.${i}`)}
              >
                <Equation tex={`x_${i + 1}=${latex(inputVector[i])}`} />
              </button>
            ))}
          </div>
          {project.transforms.length === 0 && (
            <p className={s.hint}>Belum ada operasi. Objek menggunakan matriks identitas.</p>
          )}
          {project.transforms.map((item, index) => (
            <TransformEditor key={item.id} item={item} index={index} highlighted={highlighted} />
          ))}
          <div className={s.propertyRow}>
            <Plus size={14} />
            <select
              aria-label="Tambahkan transformasi"
              value=""
              disabled={project.transforms.length >= 32}
              onChange={(e) => addTransform(e.target.value)}
            >
              <option value="" disabled>
                Tambah operasi…
              </option>
              <option value="matrix">Matriks custom</option>
              <option value="rotation">Rotasi</option>
              <option value="reflection">Refleksi</option>
              <option value="scale">Dilatasi</option>
              <option value="shear">Shear</option>
              <option value="translation">Translasi</option>
            </select>
          </div>
          <details>
            <summary>Matriks komposit</summary>
            <Equation tex={`A=${mlatex(affine.a)},\\quad t=${vlatex(affine.t)}`} />
          </details>
          {project.transforms.length > 0 && (
            <button onClick={() => commit((p) => ({ ...p, transforms: [] }))}>
              Reset transformasi
            </button>
          )}
        </details>
      )}
      {(module === "M05" || module === "M06") && (
        <details className={s.section} open>
          <summary>Learning Camera</summary>
          <VectorInput
            label="E · posisi kamera"
            value={project.camera.eye}
            onCommit={(eye) => commit((p) => ({ ...p, camera: { ...p.camera, eye } }))}
          />
          <VectorInput
            label="G · target"
            value={project.camera.target}
            onCommit={(target) => commit((p) => ({ ...p, camera: { ...p.camera, target } }))}
          />
          <VectorInput
            label="b · reference up"
            value={project.camera.up}
            onCommit={(up) => commit((p) => ({ ...p, camera: { ...p.camera, up } }))}
          />
          <button
            onClick={() => commit((p) => ({ ...p, camera: { ...p.camera, up: ["0", "0", "1"] } }))}
          >
            Gunakan reference up Z
          </button>
          <p className={s.hint}>Kamera navigasi tidak mengubah nilai ini.</p>
        </details>
      )}
      {module === "M04" && (
        <details className={s.section} open>
          <summary>Pencahayaan matematis</summary>
          <div className={s.propertyRow}>
            <label htmlFor="light-kind">Jenis cahaya</label>
            <select
              id="light-kind"
              value={project.light.kind}
              onChange={(e) =>
                commit((p) => ({
                  ...p,
                  light: { ...p.light, kind: e.target.value as typeof p.light.kind },
                }))
              }
            >
              <option value="directional">Directional</option>
              <option value="point">Point light</option>
            </select>
          </div>
          <VectorInput
            label={project.light.kind === "point" ? "L · posisi cahaya" : "l · arah menuju cahaya"}
            value={project.light.value}
            onCommit={(value) => commit((p) => ({ ...p, light: { ...p.light, value } }))}
          />
          <button
            className={s.secondary}
            onClick={() => useStore.setState({ mode: "mathematical" })}
          >
            Mathematical Lighting
          </button>
          <p className={s.hint}>
            Evaluasi pada centroid per face. Raw dot, diffuse, dan intensitas model ditampilkan
            terpisah.
          </p>
        </details>
      )}
      {module === "M06" && (
        <details className={s.section} open>
          <summary>Proyeksi pembelajaran</summary>
          {projectionOutput && projectionOutput.length === 2 && (
            <ProjectionPreview
              values={projectionOutput}
              axes={project.projection.kind === "perspective" ? "XY" : project.projection.plane}
            />
          )}
          {(
            [
              ["kind", "Jenis"],
              ["plane", "Bidang"],
              ["space", "Koordinat"],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className={s.propertyRow}>
              <label htmlFor={`projection-${key}`}>{label}</label>
              <select
                id={`projection-${key}`}
                value={
                  key === "plane" && project.projection.kind === "perspective"
                    ? "XY"
                    : project.projection[key]
                }
                disabled={key === "plane" && project.projection.kind === "perspective"}
                onChange={(e) =>
                  commit((p) => ({ ...p, projection: { ...p.projection, [key]: e.target.value } }))
                }
              >
                {(key === "kind"
                  ? [
                      ["orthographic", "Ortografis"],
                      ["perspective", "Perspektif"],
                    ]
                  : key === "plane"
                    ? [
                        ["XY", "XY"],
                        ["XZ", "XZ"],
                        ["YZ", "YZ"],
                      ]
                    : [
                        [
                          "world",
                          project.projection.kind === "perspective" ? "Langsung (kamera)" : "Dunia",
                        ],
                        ["camera", "Dunia melalui M05"],
                      ]
                ).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <RationalInput
            label="Jarak bidang d"
            value={project.projection.distance}
            onCommit={(distance) =>
              commit((p) => ({ ...p, projection: { ...p.projection, distance } }))
            }
          />
        </details>
      )}
      <details className={s.section} open={Boolean(object)}>
        <summary>Selection</summary>
        {object ? (
          <>
            <div className={s.propertyRow}>
              <span>{object.name}</span>
              <span>
                {selection?.kind} {selection?.kind !== "object" ? (selection?.index ?? 0) + 1 : ""}
              </span>
            </div>
            <div className={s.propertyRow}>
              <label htmlFor="inspect-vertex">Pilih vertex</label>
              <select
                id="inspect-vertex"
                value={selection?.kind === "vertex" ? selection.index : ""}
                onChange={(e) =>
                  select({ kind: "vertex", objectId: object.id, index: Number(e.target.value) })
                }
              >
                <option value="" disabled>
                  Vertex…
                </option>
                {object.vertices.slice(0, 256).map((_, i) => (
                  <option key={i} value={i}>
                    P{i + 1}
                  </option>
                ))}
              </select>
            </div>
            <div className={s.propertyRow}>
              <label htmlFor="inspect-face">Pilih face</label>
              <select
                id="inspect-face"
                value={selection?.kind === "face" ? selection.index : ""}
                onChange={(e) =>
                  select({ kind: "face", objectId: object.id, index: Number(e.target.value) })
                }
              >
                <option value="" disabled>
                  Face…
                </option>
                {object.faces.slice(0, 256).map((face, i) => (
                  <option key={i} value={i}>
                    F{i + 1} · {face.map((v) => `P${v + 1}`).join(", ")}
                  </option>
                ))}
              </select>
            </div>
            {selection?.kind === "vertex" && (
              <Equation
                tex={`P_${selection.index + 1}=${vlatex(sourceVector(object.vertices[selection.index]))}`}
              />
            )}
            <p className={s.hint}>
              {object.vertices.length} vertex · {meshEdges(object).length} edge triangulasi ·{" "}
              {object.faces.length} face
            </p>
            <button
              onClick={() => {
                select(null);
                commit((p) => ({ ...p, objects: p.objects.filter((o) => o.id !== object.id) }));
              }}
            >
              Hapus objek
            </button>
          </>
        ) : (
          <p className={s.hint}>Pilih objek, vertex, atau face pada viewport atau scene.</p>
        )}
        <button onClick={() => select(null)}>Gunakan titik latihan</button>
      </details>
    </aside>
  );
}
