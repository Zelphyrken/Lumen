import { RationalInput } from "../../ui/controls";
import { parseRational } from "../../domain/arithmetic/rational";
import { messageOf } from "../../domain/validation/errors";
import { useStore } from "../../application/commands/store";
import s from "../../ui/Workbench.module.css";
export function MatrixEditor({
  cells,
  onCommit,
  highlighted = [],
}: {
  cells: string[][];
  onCommit: (cells: string[][]) => void;
  highlighted?: readonly string[];
}) {
  return (
    <div
      data-matrix
      className={s.matrix}
      onPaste={(event) => {
        const text = event.clipboardData.getData("text");
        if (!/[\n;\t]/.test(text)) return;
        event.preventDefault();
        try {
          const rows = text
            .trim()
            .replace(/\r/g, "")
            .split(/[\n;]/)
            .map((row) => row.trim().split(/[\s,]+/));
          if (rows.length !== 3 || rows.some((row) => row.length !== 3))
            throw new Error("Paste memerlukan tiga baris dan tiga kolom.");
          rows.flat().forEach((v) => parseRational(v, 20));
          onCommit(rows);
        } catch (error) {
          useStore.getState().notify(messageOf(error));
        }
      }}
      onKeyDown={(event) => {
        const inputs = Array.from(event.currentTarget.querySelectorAll<HTMLInputElement>("input")),
          index = inputs.indexOf(event.target as HTMLInputElement),
          delta =
            event.key === "ArrowRight"
              ? 1
              : event.key === "ArrowLeft"
                ? -1
                : event.key === "ArrowDown"
                  ? 3
                  : event.key === "ArrowUp"
                    ? -3
                    : 0;
        if (index >= 0 && delta) {
          event.preventDefault();
          inputs[(index + delta + 9) % 9].focus();
        }
      }}
    >
      <span />
      {[1, 2, 3].map((i) => (
        <span key={i} className={s.matrixIndex}>
          {i}
        </span>
      ))}
      {cells.map((row, i) => (
        <div key={i} style={{ display: "contents" }}>
          <span className={s.matrixIndex}>{i + 1}</span>
          {row.map((v, j) => (
            <RationalInput
              key={j}
              label={`a${i + 1}${j + 1}`}
              value={v}
              limit={20}
              highlighted={highlighted.includes(`a.${i}.${j}`)}
              onCommit={(value) => {
                if (value !== v)
                  onCommit(
                    cells.map((r, ri) =>
                      r.map((cell, ci) => (ri === i && ci === j ? value : cell)),
                    ),
                  );
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
