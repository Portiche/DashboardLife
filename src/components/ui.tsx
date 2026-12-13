"use client";

import { createPortal } from "react-dom";

import React, { useEffect } from "react";
import { ArrowDownRight, ArrowUpRight, Check, Minus, X } from "lucide-react";

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export type Tone = "good" | "info" | "warn" | "bad" | "focus" | "neutral";

const TONE_TEXT: Record<Tone, string> = {
  good: "text-good",
  info: "text-info",
  warn: "text-warn",
  bad: "text-bad",
  focus: "text-focus",
  neutral: "text-ink",
};

const TONE_BG_SOFT: Record<Tone, string> = {
  good: "bg-good/12 text-good",
  info: "bg-info/12 text-info",
  warn: "bg-warn/12 text-warn",
  bad: "bg-bad/12 text-bad",
  focus: "bg-focus/12 text-focus",
  neutral: "bg-white/[0.06] text-muted",
};

const TONE_STROKE: Record<Tone, string> = {
  good: "#34d399",
  info: "#60a5fa",
  warn: "#fbbf24",
  bad: "#fb7185",
  focus: "#a78bfa",
  neutral: "#e9edf3",
};

export const inputClass =
  "w-full rounded-xl border border-line bg-canvas/60 px-3 py-2.5 text-sm text-ink placeholder:text-faint outline-none transition focus:border-info/60 focus:bg-canvas";

/* ------------------------------------------------------------------ Card */

export function Card({
  title,
  subtitle,
  icon,
  action,
  children,
  className,
  bodyClassName,
  id,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cx(
        "animate-fade-up scroll-mt-24 rounded-2xl border border-line bg-surface/90 shadow-[0_1px_0_0_rgb(255_255_255/0.03)_inset]",
        className
      )}
    >
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            {icon && (
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-muted">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              {title && <h2 className="text-[15px] font-semibold tracking-tight text-ink">{title}</h2>}
              {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-muted">{subtitle}</p>}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cx("px-5 pt-4 pb-5 sm:px-6 sm:pb-6", !title && !action && "pt-5", bodyClassName)}>
        {children}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Button */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "good";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-ink text-canvas hover:bg-white",
  secondary: "border border-line bg-white/[0.03] text-ink hover:bg-white/[0.07] hover:border-line-strong",
  ghost: "text-muted hover:bg-white/[0.05] hover:text-ink",
  danger: "border border-bad/30 bg-bad/10 text-bad hover:bg-bad/20",
  good: "bg-good text-canvas hover:brightness-110",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        "inline-flex select-none items-center justify-center gap-1.5 rounded-xl font-medium transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40",
        size === "sm" && "h-8 px-2.5 text-xs",
        size === "md" && "h-10 px-3.5 text-sm",
        size === "lg" && "h-12 px-5 text-sm",
        BUTTON_VARIANTS[variant],
        className
      )}
    >
      {children}
    </button>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cx(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-white/[0.06] hover:text-ink active:scale-95 disabled:opacity-30",
        className
      )}
    >
      {children}
    </button>
  );
}

/* ----------------------------------------------------------------- Badge */

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums",
        TONE_BG_SOFT[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------ Progress */

export function ProgressBar({
  value,
  tone = "good",
  className,
  height = "h-1.5",
}: {
  value: number;
  tone?: Tone;
  className?: string;
  height?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={cx("w-full overflow-hidden rounded-full bg-white/[0.06]", height, className)}>
      <div
        className="h-full rounded-full transition-[width] duration-700 ease-out"
        style={{ width: `${pct}%`, background: TONE_STROKE[tone] }}
      />
    </div>
  );
}

export function Ring({
  value,
  size = 120,
  stroke = 10,
  tone = "good",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  tone?: Tone;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / 0.06)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={TONE_STROKE[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
          style={{ transition: "stroke-dashoffset 0.8s cubic-bezier(0.2,0.7,0.2,1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

export function scoreTone(pct: number | null): Tone {
  if (pct === null) return "neutral";
  if (pct >= 70) return "good";
  if (pct >= 40) return "warn";
  return "bad";
}

/* ------------------------------------------------------------- Segmented */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
  size = "md",
}: {
  options: Array<{ value: T; label: React.ReactNode }>;
  value: T;
  onChange: (v: T) => void;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <div
      role="tablist"
      className={cx("inline-flex rounded-xl border border-line bg-canvas/60 p-0.5", className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "flex-1 whitespace-nowrap rounded-[10px] font-medium transition",
            size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-xs sm:text-sm",
            value === o.value ? "bg-surface-3 text-ink shadow-sm" : "text-muted hover:text-ink"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------- Field */

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 flex items-baseline justify-between gap-2 text-xs font-medium text-muted">
        <span>{label}</span>
        {hint && <span className="font-normal text-faint">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

/* ------------------------------------------------------------------ Stat */

export function Delta({
  value,
  suffix = "",
  invert = false,
  digits = 1,
}: {
  value: number | null;
  suffix?: string;
  invert?: boolean;
  digits?: number;
}) {
  if (value === null || Number.isNaN(value)) return null;
  const rounded = Number(value.toFixed(digits));
  if (rounded === 0)
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] text-faint">
        <Minus className="h-3 w-3" />
        stable
      </span>
    );
  const positive = invert ? rounded < 0 : rounded > 0;
  const Icon = rounded > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cx(
        "inline-flex items-center gap-0.5 text-[11px] font-medium tabular-nums",
        positive ? "text-good" : "text-bad"
      )}
    >
      <Icon className="h-3 w-3" />
      {rounded > 0 ? "+" : ""}
      {rounded}
      {suffix}
    </span>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "neutral",
  delta,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: Tone;
  delta?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("rounded-xl border border-line bg-canvas/40 p-3.5", className)}>
      <p className="text-[11px] font-medium uppercase tracking-wider text-faint">{label}</p>
      <p className={cx("mt-1.5 font-mono text-xl font-semibold tabular-nums tracking-tight", TONE_TEXT[tone])}>
        {value}
      </p>
      {(hint || delta) && (
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
          {delta}
          {hint && <span>{hint}</span>}
        </div>
      )}
    </div>
  );
}

/* --------------------------------------------------------- Interactions */

export function CheckRow({
  checked,
  onToggle,
  label,
  meta,
  tone = "good",
}: {
  checked: boolean;
  onToggle: () => void;
  label: React.ReactNode;
  meta?: React.ReactNode;
  tone?: Tone;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className={cx(
        "group flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.99]",
        checked
          ? "border-transparent bg-good/[0.09]"
          : "border-line bg-white/[0.015] hover:border-line-strong hover:bg-white/[0.035]"
      )}
    >
      <span
        className={cx(
          "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition",
          checked ? "animate-pop border-transparent text-canvas" : "border-line-strong group-hover:border-faint"
        )}
        style={checked ? { background: TONE_STROKE[tone] } : undefined}
      >
        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
      <span className={cx("min-w-0 flex-1 text-sm", checked ? "text-ink/70 line-through decoration-faint" : "text-ink")}>
        {label}
      </span>
      {meta && <span className="shrink-0">{meta}</span>}
    </button>
  );
}

export function ScalePicker({
  value,
  onChange,
  tone = "good",
  invert = false,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  tone?: Tone;
  invert?: boolean;
}) {
  return (
    <div className="grid grid-cols-10 gap-1">
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
        const active = value !== null && n <= value;
        const selected = value === n;
        const intensity = invert ? n / 10 : n / 10;
        return (
          <button
            key={n}
            type="button"
            aria-label={`${n} sur 10`}
            aria-pressed={selected}
            onClick={() => onChange(selected ? null : n)}
            className={cx(
              "h-9 rounded-lg text-xs font-medium tabular-nums transition active:scale-95",
              active ? "text-canvas" : "bg-white/[0.04] text-faint hover:bg-white/[0.08] hover:text-ink",
              selected && "ring-2 ring-white/30"
            )}
            style={
              active
                ? { background: TONE_STROKE[tone], opacity: 0.35 + intensity * 0.65 }
                : undefined
            }
          >
            {n}
          </button>
        );
      })}
    </div>
  );
}

export function YesNo({
  value,
  onChange,
}: {
  value: boolean | null;
  onChange: (v: boolean | null) => void;
}) {
  return (
    <div className="inline-flex shrink-0 rounded-lg border border-line bg-canvas/60 p-0.5">
      {([true, false] as const).map((v) => (
        <button
          key={String(v)}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(value === v ? null : v)}
          className={cx(
            "rounded-md px-3 py-1 text-xs font-medium transition",
            value === v
              ? v
                ? "bg-good text-canvas"
                : "bg-bad/80 text-canvas"
              : "text-muted hover:text-ink"
          )}
        >
          {v ? "Oui" : "Non"}
        </button>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------- Modal */

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = "md",
  closeOnBackdrop = true,
}: {
  closeOnBackdrop?: boolean;
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={closeOnBackdrop ? onClose : undefined}
    >
      <div
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => e.stopPropagation()}
        className={cx(
          "animate-fade-up flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-line-strong bg-surface shadow-2xl sm:rounded-2xl",
          size === "sm" && "sm:max-w-md",
          size === "md" && "sm:max-w-lg",
          size === "lg" && "sm:max-w-2xl"
        )}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/15 sm:hidden" />
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          <IconButton label="Fermer" onClick={onClose} className="-mr-1.5 -mt-1">
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && (
          <div className="border-t border-line px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------ EmptyState */

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-6 py-8 text-center">
      {icon && <div className="mb-3 text-faint">{icon}</div>}
      <p className="text-sm font-medium text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* --------------------------------------------------------- AutoTextarea */

export function TextArea({
  className,
  ...rest
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cx(inputClass, "min-h-[76px] resize-y leading-relaxed", className)} />;
}
