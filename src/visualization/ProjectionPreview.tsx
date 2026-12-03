import type { Exact } from "../domain/arithmetic/exact";
import { approximate, plain } from "../domain/arithmetic/exact";
import s from "../ui/Workbench.module.css";
export function ProjectionPreview({ values, axes }: { values: readonly Exact[]; axes: string }) {
  const [x, y] = values.map(approximate),
    extent = Math.max(1, Math.ceil(Math.abs(x)), Math.ceil(Math.abs(y))),
    px = 130 + (x / extent) * 100,
    py = 75 - (y / extent) * 55;
  if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
  return (
    <div className={s.projectionPreview}>
      <h3>Bidang hasil · 2D</h3>
      <svg
        viewBox="0 0 260 150"
        role="img"
        aria-label={`Proyeksi dua dimensi: ${values.map(plain).join(", ")}`}
      >
        <line x1="15" y1="75" x2="245" y2="75" stroke="var(--color-border-strong)" />
        <line x1="130" y1="10" x2="130" y2="140" stroke="var(--color-border-strong)" />
        <path
          d={`M130 ${py} H${px} V75`}
          fill="none"
          stroke="var(--color-secondary)"
          strokeDasharray="3 3"
        />
        <circle cx={px} cy={py} r="4" fill="var(--color-accent)" />
        <text x="240" y="90" fill="var(--color-secondary)">
          {axes[0]}
        </text>
        <text x="140" y="17" fill="var(--color-secondary)">
          {axes[1]}
        </text>
        <text x="135" y="89" fill="var(--color-secondary)">
          0
        </text>
        <text x={Math.min(235, px + 7)} y={Math.max(12, py - 7)} fill="var(--color-text)">
          P′
        </text>
      </svg>
      <p className={s.hint}>Rentang tampilan ±{extent}. Koordinat eksak tersedia di inspector.</p>
    </div>
  );
}
