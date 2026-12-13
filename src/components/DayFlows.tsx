"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Check, Minus, Moon, Plus, Quote, Sunrise, X } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { commitmentCtx, computeCommitmentPace, computeMissionProgress, formatValue, PACE_LABEL, PACE_TONE } from "@/lib/compass";
import { addDays } from "@/lib/date";
import type { DailyLog } from "@/types/cockpit";
import { QuickUpdate } from "./CompassCards";
import { Badge, Button, cx, inputClass, ScalePicker, TextArea, YesNo } from "./ui";

export const PRIORITY_FIELDS = [
  { text: "action_cash", done: "action_cash_done" },
  { text: "project_block", done: "project_block_done" },
  { text: "deliverable", done: "deliverable_done" },
] as const;

/* ============================================================ Coque */

type Step = { key: string; title: string; hint?: string; body: React.ReactNode; canSkip?: boolean };

function FlowShell({
  open,
  onClose,
  kicker,
  icon,
  steps,
  done,
}: {
  open: boolean;
  onClose: () => void;
  kicker: string;
  icon: React.ReactNode;
  steps: Step[];
  done: React.ReactNode;
}) {
  const [i, setI] = useState(0);
  const total = steps.length;
  const finished = i >= total;

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  const step = steps[Math.min(i, total - 1)];

  const close = () => {
    setI(0);
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        className="animate-fade-up flex h-full w-full flex-col bg-canvas sm:h-auto sm:max-h-[88vh] sm:max-w-xl sm:rounded-3xl sm:border sm:border-line-strong sm:bg-surface"
      >
        {/* En-tête : progression */}
        <div className="flex items-center gap-3 px-5 pt-[calc(1rem+env(safe-area-inset-top))] sm:pt-5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] text-muted">{icon}</span>
          <div className="flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-faint">{kicker}</p>
            <div className="mt-1.5 flex gap-1">
              {steps.map((s, k) => (
                <span
                  key={s.key}
                  className={cx("h-1 flex-1 rounded-full transition-colors", k < i || finished ? "bg-good" : k === i ? "bg-ink" : "bg-white/10")}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Fermer"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:bg-white/[0.05] hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Corps */}
        <div key={finished ? "done" : step.key} className="animate-fade-up flex-1 overflow-y-auto px-5 pb-6 pt-8 sm:px-8">
          {finished ? (
            done
          ) : (
            <>
              <h2 className="text-2xl font-semibold leading-tight tracking-tight sm:text-[28px]">{step.title}</h2>
              {step.hint && <p className="mt-2 text-sm text-muted">{step.hint}</p>}
              <div className="mt-7">{step.body}</div>
            </>
          )}
        </div>

        {/* Pied */}
        <div className="flex items-center gap-2 border-t border-line px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:px-8 sm:pb-4">
          {finished ? (
            <Button variant="primary" className="h-12 flex-1 text-[15px]" onClick={close}>
              Fermer
            </Button>
          ) : (
            <>
              {i > 0 && (
                <Button variant="ghost" className="h-12" onClick={() => setI((x) => x - 1)} aria-label="Retour">
                  <ArrowLeft className="h-4 w-4" />
                </Button>
              )}
              <Button variant="primary" className="h-12 flex-1 text-[15px]" onClick={() => setI((x) => x + 1)}>
                {i === total - 1 ? "Terminer" : "Continuer"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ====================================================== Briques */

function BigToggle({ checked, label, onToggle }: { checked: boolean; label: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className={cx(
        "flex w-full items-center gap-3 rounded-2xl border px-4 py-4 text-left text-[15px] transition active:scale-[0.99]",
        checked ? "border-good/40 bg-good/[0.08]" : "border-line bg-surface hover:border-line-strong"
      )}
    >
      <span
        className={cx(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition",
          checked ? "border-transparent bg-good text-canvas" : "border-line-strong"
        )}
      >
        {checked && <Check className="h-4 w-4" strokeWidth={3} />}
      </span>
      <span className={cx(checked && "text-muted line-through decoration-faint")}>{label}</span>
    </button>
  );
}

function PrioritiesToggles({ dateKey }: { dateKey: string }) {
  const { data, updateDailyLog } = useCockpit();
  const log = data.daily_logs[dateKey];
  const defined = log ? PRIORITY_FIELDS.filter((f) => log[f.text].trim()) : [];
  if (!log || defined.length === 0) return null;
  return (
    <div className="space-y-2.5">
      {defined.map((f) => (
        <BigToggle
          key={f.text}
          checked={Boolean(log[f.done])}
          label={log[f.text]}
          onToggle={() => updateDailyLog(dateKey, (p) => ({ ...p, [f.done]: !p[f.done] }))}
        />
      ))}
    </div>
  );
}

function SleepStepper({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-line bg-surface px-2 py-2">
      <button
        type="button"
        aria-label="Moins 30 min"
        onClick={() => onChange(Math.max(0, Math.round(((value ?? 7) - 0.5) * 2) / 2))}
        className="flex h-12 w-12 items-center justify-center rounded-xl text-muted hover:bg-white/[0.05] hover:text-ink"
      >
        <Minus className="h-5 w-5" />
      </button>
      <span className="font-mono text-3xl font-semibold tabular-nums">
        {value ?? "—"}
        <span className="ml-1 text-base font-normal text-muted">h</span>
      </span>
      <button
        type="button"
        aria-label="Plus 30 min"
        onClick={() => onChange(Math.min(14, Math.round(((value ?? 6.5) + 0.5) * 2) / 2))}
        className="flex h-12 w-12 items-center justify-center rounded-xl text-muted hover:bg-white/[0.05] hover:text-ink"
      >
        <Plus className="h-5 w-5" />
      </button>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-faint">{children}</p>;
}

/* ================================================== Démarrer la journée */

export function StartDayFlow({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? <StartDayFlowInner onClose={onClose} /> : null;
}

function StartDayFlowInner({ onClose }: { onClose: () => void }) {
  const open = true;
  const { data, selectedDate, todayKey, currentLog, updateDailyLog } = useCockpit();
  const patch = (p: Partial<DailyLog>) => updateDailyLog(selectedDate, (prev) => ({ ...prev, ...p }));
  const yKey = addDays(selectedDate, -1);
  const yLog = data.daily_logs[yKey];
  const hasYesterday = Boolean(yLog && PRIORITY_FIELDS.some((f) => yLog[f.text].trim()));
  const { vision, compass } = data.settings;
  const mission = computeMissionProgress(compass, todayKey);
  const ctx = useMemo(() => commitmentCtx(data), [data]);
  const manualCommitments = compass.commitments.filter((c) => !c.archived && c.source === "manual");

  const steps: Step[] = [];
  if (hasYesterday) {
    steps.push({
      key: "hier",
      title: "As-tu tenu tes non négociables d'hier ?",
      hint: "Coche ce qui a été fait. Pas fait ? Pas de procès : tu le reprends aujourd'hui si ça compte encore.",
      body: <PrioritiesToggles dateKey={yKey} />,
    });
  }
  steps.push({
    key: "forme",
    title: "Comment tu te sens ce matin ?",
    body: (
      <div className="space-y-6">
        <div>
          <Label>Heures de sommeil</Label>
          <SleepStepper value={currentLog.sleep_hours} onChange={(v) => patch({ sleep_hours: v })} />
        </div>
        <div>
          <Label>Énergie · {currentLog.energy ?? "—"}/10</Label>
          <ScalePicker value={currentLog.energy} onChange={(v) => patch({ energy: v })} tone="good" />
        </div>
      </div>
    ),
  });
  steps.push({
    key: "taches",
    title: "Quelles sont tes 3 tâches non négociables aujourd'hui ?",
    hint: "La première est la plus importante. Une seule suffit.",
    body: (
      <div className="space-y-2.5">
        {PRIORITY_FIELDS.map((f, i) => (
          <div key={f.text} className="flex items-center gap-3">
            <span
              className={cx(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-sm font-semibold",
                i === 0 ? "bg-good text-canvas" : "bg-white/[0.06] text-muted"
              )}
            >
              {i + 1}
            </span>
            <input
              autoFocus={i === 0 && !currentLog.action_cash}
              value={currentLog[f.text]}
              onChange={(e) => patch({ [f.text]: e.target.value } as Partial<DailyLog>)}
              placeholder={i === 0 ? "Si je ne fais qu'une chose, c'est…" : "Optionnel"}
              className={cx(inputClass, "h-12 text-[15px]")}
            />
          </div>
        ))}
      </div>
    ),
  });
  steps.push({
    key: "pourquoi",
    title: "As-tu relu ton pourquoi ?",
    hint: "Prends 10 secondes. C'est pour ça que tu te lèves.",
    body: (
      <div className="space-y-4">
        {mission && (
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-good">
            {compass.mission_title} · jour {mission.day} sur {mission.total}
          </p>
        )}
        {vision ? (
          <p className="flex gap-3 text-lg font-medium leading-snug">
            <Quote className="mt-1 h-5 w-5 shrink-0 text-good" />
            <span className="whitespace-pre-line">{vision}</span>
          </p>
        ) : (
          <p className="text-sm text-muted">Tu n&apos;as pas encore écrit ton pourquoi. Fais-le dans Mon cap.</p>
        )}
        {compass.identity && (
          <p className="text-[15px] text-muted">
            Je suis quelqu&apos;un {compass.identity.replace(/^(je suis )?quelqu'un\s*/i, "")}
          </p>
        )}
        {compass.outcomes.length > 0 && (
          <div className="rounded-2xl border border-line bg-surface p-4">
            <Label>Au dernier jour, j&apos;ai réussi à</Label>
            <ul className="space-y-1.5 text-[15px]">
              {compass.outcomes.map((o, k) => (
                <li key={k} className="flex gap-2.5">
                  <span className="font-mono text-sm text-good">{k + 1}.</span>
                  {o}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    ),
  });
  if (manualCommitments.length > 0) {
    steps.push({
      key: "engagements",
      title: "As-tu mis à jour tes engagements ?",
      hint: "Seulement si quelque chose a bougé. Sinon, continue.",
      body: (
        <div className="space-y-3">
          {manualCommitments.map((c) => {
            const pace = computeCommitmentPace(c, todayKey, ctx);
            return (
              <div key={c.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium">{c.label}</p>
                  <Badge tone={PACE_TONE[pace.status]}>{PACE_LABEL[pace.status]}</Badge>
                </div>
                <p className="mt-1 font-mono text-xs tabular-nums text-muted">
                  {formatValue(pace.current, c.unit)} / {formatValue(c.target_value, c.unit)}
                </p>
                <div className="mt-3">
                  <QuickUpdate c={c} />
                </div>
              </div>
            );
          })}
        </div>
      ),
    });
  }

  const first = currentLog.action_cash.trim();

  return (
    <FlowShell
      open={open}
      onClose={onClose}
      kicker="Démarrer ma journée"
      icon={<Sunrise className="h-4 w-4" />}
      steps={steps}
      done={
        <div className="flex flex-col items-center pt-10 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-good text-canvas">
            <Check className="h-8 w-8" strokeWidth={3} />
          </span>
          <h2 className="mt-6 text-2xl font-semibold tracking-tight">C&apos;est parti.</h2>
          {first ? (
            <p className="mt-3 max-w-sm text-[15px] text-muted">
              Aujourd&apos;hui, ta priorité : <span className="font-medium text-ink">{first}</span>
            </p>
          ) : (
            <p className="mt-3 text-[15px] text-muted">Un jour à la fois.</p>
          )}
        </div>
      }
    />
  );
}

/* =================================================== Finir la journée */

const QUESTIONS = [
  { key: "q_acted_for_self", label: "J'ai fait quelque chose pour moi" },
  { key: "q_contacted_loved_one", label: "J'ai parlé à quelqu'un qui compte" },
  { key: "q_aligned_with_plan", label: "J'ai avancé sur mon plan" },
] as const;

export function EndDayFlow({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? <EndDayFlowInner onClose={onClose} /> : null;
}

function EndDayFlowInner({ onClose }: { onClose: () => void }) {
  const open = true;
  const { data, selectedDate, todayKey, currentLog, updateDailyLog } = useCockpit();
  const patch = (p: Partial<DailyLog>) => updateDailyLog(selectedDate, (prev) => ({ ...prev, ...p }));
  const hasPriorities = PRIORITY_FIELDS.some((f) => currentLog[f.text].trim());
  const mission = computeMissionProgress(data.settings.compass, todayKey);

  const steps: Step[] = [];
  if (hasPriorities) {
    steps.push({
      key: "taches",
      title: "As-tu tenu tes non négociables ?",
      body: <PrioritiesToggles dateKey={selectedDate} />,
    });
  }
  steps.push({
    key: "humeur",
    title: "Comment s'est passée ta journée ?",
    body: (
      <div className="space-y-6">
        <div>
          <Label>Moral · {currentLog.mood ?? "—"}/10</Label>
          <ScalePicker value={currentLog.mood} onChange={(v) => patch({ mood: v })} tone="good" />
        </div>
        <div>
          <Label>Stress · {currentLog.stress ?? "—"}/10</Label>
          <ScalePicker value={currentLog.stress} onChange={(v) => patch({ stress: v })} tone="warn" />
        </div>
      </div>
    ),
  });
  steps.push({
    key: "questions",
    title: "Aujourd'hui…",
    body: (
      <div className="space-y-2.5">
        {QUESTIONS.map((q) => (
          <div key={q.key} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5">
            <span className="text-[15px]">{q.label}</span>
            <YesNo value={currentLog[q.key]} onChange={(v) => patch({ [q.key]: v })} />
          </div>
        ))}
      </div>
    ),
  });
  steps.push({
    key: "fierte",
    title: "Aujourd'hui, je suis fier de…",
    hint: "Même petit. Surtout petit.",
    body: (
      <div className="space-y-5">
        <input
          autoFocus={!currentLog.win}
          value={currentLog.win}
          onChange={(e) => patch({ win: e.target.value })}
          placeholder="Ex. : je suis sorti courir alors que je n'avais pas envie"
          className={cx(inputClass, "h-12 text-[15px]")}
        />
        <div>
          <Label>Merci pour…</Label>
          <input
            value={currentLog.gratitude}
            onChange={(e) => patch({ gratitude: e.target.value })}
            placeholder="Une personne, un moment, un truc simple"
            className={cx(inputClass, "h-12 text-[15px]")}
          />
        </div>
      </div>
    ),
  });
  steps.push({
    key: "tete",
    title: "Ce que tu as dans la tête",
    hint: "Optionnel. Vide ton sac, personne d'autre ne le lira.",
    body: (
      <TextArea
        rows={7}
        value={currentLog.evening_note}
        onChange={(e) => patch({ evening_note: e.target.value })}
        placeholder="Écris sans réfléchir…"
        className="text-[15px]"
      />
    ),
  });

  return (
    <FlowShell
      open={open}
      onClose={onClose}
      kicker="Finir ma journée"
      icon={<Moon className="h-4 w-4" />}
      steps={steps}
      done={
        <div className="flex flex-col items-center pt-10 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-focus text-canvas">
            <Moon className="h-7 w-7" />
          </span>
          <h2 className="mt-6 text-2xl font-semibold tracking-tight">
            {mission ? `Jour ${mission.day} bouclé.` : "Journée bouclée."}
          </h2>
          <p className="mt-3 max-w-sm text-[15px] text-muted">
            {currentLog.win ? (
              <>
                Tu peux être fier de : <span className="text-ink">{currentLog.win}</span>
              </>
            ) : (
              "Repose-toi. Demain, on recommence."
            )}
          </p>
        </div>
      }
    />
  );
}
