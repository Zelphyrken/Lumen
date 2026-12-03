import { useId, useState, useEffect, type ReactNode, type ComponentProps } from "react";
import { Dialog as PrimitiveDialog, DropdownMenu } from "radix-ui";
import { parseRational } from "../domain/arithmetic/rational";
import { messageOf } from "../domain/validation/errors";
import s from "./Workbench.module.css";
import { useStore } from "../application/commands/store";
export function IconButton({
  label,
  children,
  ...props
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      {...props}
      className={`${s.iconButton} ${props.className ?? ""}`}
      title={label}
      aria-label={label}
    >
      {children}
    </button>
  );
}
export function Equation({ tex, description }: { tex: string; description?: string }) {
  const [html, setHtml] = useState("");
  useEffect(() => {
    let active = true;
    void import("katex").then(({ default: katex }) => {
      const rendered = katex.renderToString(tex, {
        displayMode: true,
        throwOnError: false,
        trust: false,
        strict: "ignore",
        output: "htmlAndMathml",
        maxExpand: 200,
        maxSize: 20,
      });
      if (active) setHtml(rendered);
    });
    return () => {
      active = false;
    };
  }, [tex]);
  return (
    <div
      className={s.equation}
      role="group"
      aria-label={description}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
export function RationalInput({
  label,
  value,
  onCommit,
  limit = 100,
  highlighted = false,
}: {
  label: string;
  value: string;
  onCommit: (value: string) => void;
  limit?: number;
  highlighted?: boolean;
}) {
  const id = useId(),
    [draft, setDraft] = useState(value),
    [error, setError] = useState("");
  const markDraft = (message: string) =>
    useStore.setState((state) => {
      const next = { ...state.draftErrors };
      if (message) next[id] = message;
      else delete next[id];
      return { draftErrors: next, ...(message ? { playing: false } : {}) };
    });
  useEffect(() => {
    setDraft(value);
    setError("");
    markDraft("");
  }, [value]);
  useEffect(
    () => () => {
      markDraft("");
    },
    [],
  );
  function commit() {
    try {
      parseRational(draft, limit);
      onCommit(draft.trim());
      setError("");
      markDraft("");
    } catch (error) {
      setError(messageOf(error));
      markDraft(messageOf(error));
    }
  }
  return (
    <div className={s.field}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={draft}
        data-highlighted={highlighted}
        spellCheck={false}
        autoComplete="off"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          markDraft(e.target.value === value ? "" : "Draft belum diterapkan");
          try {
            parseRational(e.target.value, limit);
            setError("");
          } catch (error) {
            setError(messageOf(error));
          }
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.currentTarget.blur();
          }
          if (e.key === "Escape") {
            setDraft(value);
            setError("");
            markDraft("");
          }
        }}
      />
      {error && (
        <span id={`${id}-error`} className={s.fieldError} role="status">
          {error}
        </span>
      )}
    </div>
  );
}
export function VectorInput({
  label,
  value,
  onCommit,
  limit = 100,
}: {
  label: string;
  value: [string, string, string];
  onCommit: (value: [string, string, string]) => void;
  limit?: number;
}) {
  return (
    <div>
      <div className={s.vectorTitle}>{label}</div>
      <div className={s.vector}>
        {value.map((v, i) => (
          <RationalInput
            key={i}
            label={`${label} ${["X", "Y", "Z"][i]}`}
            value={v}
            limit={limit}
            onCommit={(text) => {
              if (text === v) return;
              const next = [...value] as [string, string, string];
              next[i] = text;
              onCommit(next);
            }}
          />
        ))}
      </div>
    </div>
  );
}
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <PrimitiveDialog.Root open={open} onOpenChange={onOpenChange}>
      <PrimitiveDialog.Portal>
        <PrimitiveDialog.Overlay className={s.overlay} />
        <PrimitiveDialog.Content className={s.dialog}>
          <PrimitiveDialog.Title>{title}</PrimitiveDialog.Title>
          <PrimitiveDialog.Description>{description}</PrimitiveDialog.Description>
          {children}
        </PrimitiveDialog.Content>
      </PrimitiveDialog.Portal>
    </PrimitiveDialog.Root>
  );
}
export function Menu({
  label,
  items,
}: {
  label: string;
  items: ({ label: string; action: () => void; shortcut?: string; disabled?: boolean } | null)[];
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>{label}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className={s.menu} sideOffset={4} align="start">
          {items.map((item, i) =>
            item ? (
              <DropdownMenu.Item
                key={i}
                className={s.menuItem}
                onSelect={item.action}
                disabled={item.disabled}
              >
                {item.label}
                {item.shortcut && <kbd>{item.shortcut}</kbd>}
              </DropdownMenu.Item>
            ) : (
              <DropdownMenu.Separator key={i} className={s.menuSeparator} />
            ),
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
export function Splitter({
  orientation,
  value,
  min,
  max,
  onChange,
  label,
}: {
  orientation: "horizontal" | "vertical";
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
}) {
  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation={orientation}
      aria-valuenow={Math.round(value)}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      className={orientation === "vertical" ? s.splitter : s.horizontalSplitter}
      onKeyDown={(e) => {
        const delta =
          e.key === "ArrowRight" || e.key === "ArrowUp"
            ? 8
            : e.key === "ArrowLeft" || e.key === "ArrowDown"
              ? -8
              : 0;
        if (delta) {
          e.preventDefault();
          onChange(Math.max(min, Math.min(max, value + delta)));
        }
      }}
      onPointerDown={(e) => {
        e.preventDefault();
        const initial = orientation === "vertical" ? e.clientX : e.clientY,
          start = value;
        e.currentTarget.setPointerCapture(e.pointerId);
        const target = e.currentTarget;
        const move = (event: PointerEvent) => {
          const current = orientation === "vertical" ? event.clientX : event.clientY;
          onChange(
            Math.max(
              min,
              Math.min(
                max,
                start + (orientation === "vertical" ? current - initial : initial - current),
              ),
            ),
          );
        };
        const end = () => {
          target.removeEventListener("pointermove", move);
          target.removeEventListener("pointerup", end);
        };
        target.addEventListener("pointermove", move);
        target.addEventListener("pointerup", end);
      }}
    />
  );
}
