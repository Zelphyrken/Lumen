import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { DropdownMenu } from "radix-ui";
import { calculationText } from "../../domain/calculation/export";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Square,
  Maximize2,
  Minimize2,
  ChevronDown,
  Copy,
  Download,
} from "lucide-react";
import { useStore } from "../../application/commands/store";
import { useReducedMotion } from "../../application/preferences/useReducedMotion";
import type { LessonResult } from "../../domain/calculation/trace";
import { modules } from "../../application/orchestration/calculate";
import { messageOf } from "../../domain/validation/errors";
import { exportText } from "../../infrastructure/platform/files";
import { Equation, IconButton } from "../../ui/controls";
import s from "../../ui/Workbench.module.css";
export function calculationMarkdown(result: LessonResult): string {
  return `# ${result.module} · ${result.operation}\n\n${result.steps.map((step) => `## ${step.index + 1}. ${step.title}\n\n${step.explanation}\n\n$$\n${step.after}\n$$`).join("\n\n")}\n\n${result.interpretation}\n\nSource: ${result.source}\n`;
}
export function CalculationInspector({
  result,
  expanded,
  onExpand,
  onCollapse,
  symbol,
  onSymbol,
}: {
  result: LessonResult;
  expanded: boolean;
  onExpand: () => void;
  onCollapse: () => void;
  symbol: string | null;
  onSymbol: (symbol: string | null) => void;
}) {
  const index = useStore((t) => t.step),
    playing = useStore((t) => t.playing),
    seek = useStore((t) => t.seek),
    speed = useStore((t) => t.speed),
    showAll = useStore((t) => t.showAll),
    workspace = useStore((t) => t.workspace),
    preferences = useStore((t) => t.preferences),
    draftErrors = useStore((t) => t.draftErrors);
  const info = modules.find((m) => m.info.id === result.module)!.info,
    active = result.steps[Math.min(index, result.steps.length - 1)],
    last = index >= result.steps.length - 1,
    body = useRef<HTMLDivElement>(null),
    invalidDraft = Object.keys(draftErrors).length > 0;
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (!playing || invalidDraft || result.validity.kind !== "valid") return;
    if (last) {
      useStore.setState({ playing: false });
      return;
    }
    const delay = gsap.delayedCall(active.duration / 1000 / speed, () =>
      useStore.setState((s) => ({ step: Math.min(s.step + 1, result.steps.length - 1) })),
    );
    return () => {
      delay.kill();
    };
  }, [playing, index, speed, result, last, active, invalidDraft]);
  useEffect(() => {
    if (!body.current || reducedMotion) return;
    const context = gsap.context(() => {
      gsap.fromTo(
        body.current,
        { opacity: 0.65 },
        { opacity: 1, duration: 0.14, ease: "power1.out" },
      );
    });
    return () => context.revert();
  }, [index, reducedMotion]);
  async function copy(format: "latex" | "text" = "latex") {
    try {
      await navigator.clipboard.writeText(
        format === "latex"
          ? result.steps.map((step) => step.after).join("\n")
          : calculationText(result),
      );
      useStore.getState().notify(`Perhitungan ${format === "latex" ? "LaTeX" : "teks"} disalin.`);
    } catch (error) {
      useStore.getState().notify(messageOf(error));
    }
  }
  const definition = result.legend.find((item) => item.id === symbol),
    reveal = workspace !== "Learn" || last;
  return (
    <section
      className={s.calculation}
      style={{
        height: expanded ? "calc(100% - 130px)" : preferences.calculationHeight,
        maxHeight: expanded ? "none" : undefined,
      }}
      aria-label="Calculation Inspector"
    >
      <div className={s.calcHeader}>
        <h2>
          {result.module} · {result.operation}
          <span>Laboratorium Perhitungan</span>
        </h2>
        <button aria-pressed={showAll} onClick={() => useStore.setState({ showAll: !showAll })}>
          Semua langkah
        </button>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <IconButton label="Salin perhitungan">
              <Copy />
            </IconButton>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className={s.menu} sideOffset={4}>
              <DropdownMenu.Item className={s.menuItem} onSelect={() => void copy("latex")}>
                Salin LaTeX
              </DropdownMenu.Item>
              <DropdownMenu.Item className={s.menuItem} onSelect={() => void copy("text")}>
                Salin teks
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        <IconButton
          label="Ekspor perhitungan Markdown"
          onClick={() => {
            void exportText(calculationMarkdown(result), `${result.module}-perhitungan.md`).catch(
              (error) => useStore.getState().notify(messageOf(error)),
            );
          }}
        >
          <Download />
        </IconButton>
        <IconButton
          label={expanded ? "Kembalikan panel perhitungan" : "Perluas panel perhitungan"}
          onClick={onExpand}
        >
          {expanded ? <Minimize2 /> : <Maximize2 />}
        </IconButton>
        <IconButton label="Tutup panel perhitungan" onClick={onCollapse}>
          <ChevronDown />
        </IconButton>
      </div>
      <div className={s.calcBody}>
        <div className={s.lessonIntro}>
          <h3>Tujuan pembelajaran</h3>
          <p>{info.objective}</p>
          <Equation tex={result.formula ?? info.formula} />
          <details>
            <summary>Definisi dan legenda</summary>
            <p>{info.definition}</p>
            <div className={s.symbolList}>
              {result.legend.map((item) => (
                <button
                  key={item.id}
                  aria-pressed={symbol === item.id}
                  title={item.meaning}
                  onClick={() => onSymbol(symbol === item.id ? null : item.id)}
                >
                  <Equation tex={item.symbol} />
                </button>
              ))}
            </div>
            {definition && (
              <div className={s.symbolInfo}>
                {definition.meaning}
                <br />
                Asal nilai: {definition.source}
              </div>
            )}
            <p className={s.source}>{result.source}</p>
          </details>
        </div>
        <div className={s.stepBody} ref={body}>
          {result.contextNotice && <p className={s.hint}>{result.contextNotice}</p>}
          {invalidDraft && (
            <p className={s.fieldError} role="status">
              Draft belum diterapkan. Perbaiki input atau tekan Esc; hasil valid sebelumnya
              dipertahankan.
            </p>
          )}
          {result.validity.kind !== "valid" && (
            <p className={s.fieldError} role="alert">
              {result.validity.message}
            </p>
          )}
          {showAll ? (
            result.steps.map((step) => (
              <div className={s.stepDetail} key={step.id}>
                <h3>
                  {step.index + 1}. {step.title}
                </h3>
                <Equation tex={step.after} />
                <p>{step.explanation}</p>
                <button onClick={() => seek(step.index)}>Pilih langkah</button>
              </div>
            ))
          ) : (
            <>
              <div className={s.stepCount}>
                <span>
                  LANGKAH {index + 1} / {result.steps.length}
                </span>
                <span>
                  {active.group.startsWith("row-")
                    ? `BARIS ${Number(active.group.slice(-1)) + 1}`
                    : "EKSAK"}
                </span>
              </div>
              <h3>{active.title}</h3>
              <Equation tex={active.after} description={`Persamaan langkah ${index + 1}`} />
              <p aria-live="polite" aria-atomic="true">
                {active.explanation}
              </p>
              {active.operands.length > 0 && (
                <div className={s.symbolList}>
                  {active.operands.map((operand) => (
                    <button
                      key={operand}
                      aria-pressed={symbol === operand}
                      onClick={() => onSymbol(operand)}
                    >
                      {operand.startsWith("a.")
                        ? `a${Number(operand.split(".")[1]) + 1}${Number(operand.split(".")[2]) + 1}`
                        : operand}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {reveal && result.finalEquation && (
            <div className={s.result}>
              <h3>Hasil dan interpretasi</h3>
              <Equation tex={result.finalEquation} description="Hasil akhir eksak" />
              <p>{result.interpretation}</p>
            </div>
          )}
        </div>
        <nav className={s.stepList} aria-label="Daftar langkah perhitungan">
          {result.steps.map((step) => (
            <button
              key={step.id}
              aria-current={index === step.index ? "step" : undefined}
              aria-pressed={index === step.index}
              onClick={() => seek(step.index)}
            >
              <span>{step.index + 1}</span>
              <span>{step.title}</span>
            </button>
          ))}
        </nav>
      </div>
      <div className={s.playback} role="toolbar" aria-label="Kontrol playback">
        <IconButton
          label="Langkah sebelumnya"
          disabled={index === 0}
          onClick={() => seek(index - 1)}
        >
          <SkipBack />
        </IconButton>
        <button
          className={s.primary}
          aria-label={playing ? "Jeda playback" : "Putar playback"}
          disabled={result.validity.kind !== "valid" || invalidDraft}
          onClick={() => useStore.setState({ playing: !playing, step: last ? 0 : index })}
        >
          {playing ? <Pause /> : <Play />}
          <span>{playing ? "Jeda" : "Putar"}</span>
        </button>
        <IconButton
          label="Langkah berikutnya"
          disabled={last || invalidDraft}
          onClick={() => seek(index + 1)}
        >
          <SkipForward />
        </IconButton>
        <IconButton
          label="Ulangi playback"
          disabled={invalidDraft || result.validity.kind !== "valid"}
          onClick={() => useStore.setState({ step: 0, playing: true })}
        >
          <RotateCcw />
        </IconButton>
        <IconButton label="Reset playback" onClick={() => seek(0)}>
          <Square />
        </IconButton>
        <input
          aria-label="Timeline perhitungan"
          type="range"
          min="0"
          max={result.steps.length - 1}
          value={Math.min(index, result.steps.length - 1)}
          onChange={(e) => seek(Number(e.target.value))}
        />
        <span className={s.stepCounter}>
          {index + 1} / {result.steps.length}
        </span>
        <select
          aria-label="Kecepatan playback"
          value={speed}
          onChange={(e) => useStore.setState({ speed: Number(e.target.value) })}
        >
          {[0.5, 0.75, 1, 1.5, 2].map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
      </div>
    </section>
  );
}
