"use client";

import React, { useCallback, useMemo } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  LifeBuoy,
  Plus,
  RefreshCw,
  Zap,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { useStravaSync } from "@/hooks/useStrava";
import type { Commitment } from "@/types/cockpit";
import { toast } from "./Toaster";
import { cx, Modal } from "./ui";

/** Pas du bouton rapide (1 par défaut pour un engagement manuel qui n'est pas en €). */
export function quickStepOf(c: Commitment) {
  if (c.source !== "manual" || c.archived) return 0;
  if (c.quick_step !== undefined) return c.quick_step;
  // Par défaut, seulement pour ce qui se compte (séances, candidatures, appels…)
  if (c.direction === "down") return 0;
  return /€|\b(kg|km|m|h|min|heures?|minutes?|%)\b/i.test(c.unit) ? 0 : 1;
}

/** Habitude liée (explicite, ou devinée pour un engagement « séance / sport »). */
export function linkedHabitOf(c: Commitment, habitIds: string[]) {
  if (c.habit_id !== undefined) return c.habit_id || null;
  const txt = `${c.label} ${c.unit}`.toLowerCase();
  if (/(s[ée]ance|sport|entra[iî]nement|muscu)/.test(txt) && habitIds.includes("sport")) return "sport";
  return null;
}

function unitLabel(step: number, unit: string) {
  if (!unit) return "";
  if (Math.abs(step) === 1 && unit.length > 3 && unit.endsWith("s")) return unit.slice(0, -1);
  return unit;
}

export function useQuickActions() {
  const { data, todayKey, updateSettings, updateDailyLog } = useCockpit();
  const habits = useMemo(() => data.settings.habits.filter((h) => !h.archived), [data.settings.habits]);
  const todayLog = data.daily_logs[todayKey];

  /** +step sur un engagement, coche l'habitude liée, avec annulation. */
  const bumpCommitment = useCallback(
    (id: string, silent = false) => {
      const c = data.settings.compass.commitments.find((x) => x.id === id);
      if (!c) return false;
      const step = quickStepOf(c) || 1;
      const habitId = linkedHabitOf(
        c,
        habits.map((h) => h.id)
      );
      const prevValue = c.current_value;
      const prevHistory = c.history;
      const habitWasDone = habitId ? Boolean(data.daily_logs[todayKey]?.habits_completed?.[habitId]) : true;
      const nextValue = Math.round((prevValue + step) * 100) / 100;

      updateSettings((p) => ({
        ...p,
        compass: {
          ...p.compass,
          commitments: p.compass.commitments.map((x) =>
            x.id === id
              ? {
                  ...x,
                  current_value: nextValue,
                  history: [...x.history.filter((h) => h.date !== todayKey), { date: todayKey, value: nextValue }],
                }
              : x
          ),
        },
      }));
      if (habitId && !habitWasDone) {
        updateDailyLog(todayKey, (prev) => ({
          ...prev,
          habits_completed: { ...prev.habits_completed, [habitId]: true },
        }));
      }

      const undo = () => {
        updateSettings((p) => ({
          ...p,
          compass: {
            ...p.compass,
            commitments: p.compass.commitments.map((x) =>
              x.id === id ? { ...x, current_value: prevValue, history: prevHistory } : x
            ),
          },
        }));
        if (habitId && !habitWasDone) {
          updateDailyLog(todayKey, (prev) => ({
            ...prev,
            habits_completed: { ...prev.habits_completed, [habitId]: false },
          }));
        }
      };

      if (!silent) {
        const habit = habits.find((h) => h.id === habitId);
        toast(
          `${c.label} : ${nextValue.toLocaleString("fr-FR")}${c.target_value ? ` / ${c.target_value.toLocaleString("fr-FR")}` : ""}${
            habit && !habitWasDone ? ` · « ${habit.label} » coché` : ""
          }`,
          { undo }
        );
      }
      return true;
    },
    [data.settings.compass.commitments, data.daily_logs, habits, todayKey, updateSettings, updateDailyLog]
  );

  /** Coche (ou décoche) une habitude pour aujourd'hui. */
  const toggleHabit = useCallback(
    (habitId: string, force?: boolean) => {
      const h = habits.find((x) => x.id === habitId);
      if (!h) return false;
      const was = Boolean(data.daily_logs[todayKey]?.habits_completed?.[habitId]);
      const next = force ?? !was;
      if (next === was) {
        toast(`« ${h.label} » est déjà coché aujourd'hui.`);
        return true;
      }
      updateDailyLog(todayKey, (prev) => ({ ...prev, habits_completed: { ...prev.habits_completed, [habitId]: next } }));
      if (next) {
        toast(`« ${h.label} » coché pour aujourd'hui`, {
          undo: () =>
            updateDailyLog(todayKey, (prev) => ({
              ...prev,
              habits_completed: { ...prev.habits_completed, [habitId]: was },
            })),
        });
      }
      return true;
    },
    [habits, data.daily_logs, todayKey, updateDailyLog]
  );

  const commitments = data.settings.compass.commitments.filter((c) => quickStepOf(c) > 0);

  /** « Séance faite » : l'engagement lié au sport s'il existe, sinon l'habitude sport. */
  const sessionDone = useCallback(() => {
    const ids = habits.map((h) => h.id);
    const c = commitments.find((x) => linkedHabitOf(x, ids) === "sport");
    if (c) return bumpCommitment(c.id);
    const sport = habits.find((h) => h.id === "sport") ?? habits.find((h) => /sport|mouvement|séance/i.test(h.label));
    if (sport) return toggleHabit(sport.id, true);
    return false;
  }, [habits, commitments, bumpCommitment, toggleHabit]);

  return { habits, todayLog, commitments, bumpCommitment, toggleHabit, sessionDone };
}

/* ================================================================ UI */

export function QuickActionsBar({
  onExpense,
  onIncome,
}: {
  onExpense: () => void;
  onIncome: () => void;
}) {
  const { data } = useCockpit();
  const { habits, todayLog, commitments, bumpCommitment, toggleHabit } = useQuickActions();
  const { sync, syncing } = useStravaSync();
  const strava = data.settings.integrations.strava;

  return (
    <div className="animate-fade-up">
      <div className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">
        <Zap className="h-3.5 w-3.5" /> Actions rapides
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {commitments.map((c) => {
          const step = quickStepOf(c);
          return (
            <Chip key={c.id} onClick={() => bumpCommitment(c.id)} tone="good" title={c.label}>
              <Plus className="h-3.5 w-3.5" />
              {`${step} ${unitLabel(step, c.unit) || c.label}`}
            </Chip>
          );
        })}
        {habits.map((h) => {
          const done = Boolean(todayLog?.habits_completed?.[h.id]);
          return (
            <Chip key={h.id} onClick={() => toggleHabit(h.id)} active={done}>
              {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <span className="h-3.5 w-3.5 rounded border border-current opacity-50" />}
              {h.label}
            </Chip>
          );
        })}
        <Chip onClick={onExpense}>
          <ArrowDownRight className="h-3.5 w-3.5 text-bad" /> Dépense
        </Chip>
        <Chip onClick={onIncome}>
          <ArrowUpRight className="h-3.5 w-3.5 text-good" /> Revenu
        </Chip>
        {strava && (
          <Chip
            onClick={async () => {
              const n = await sync();
              if (n !== null) toast(n > 0 ? `${n} nouvelle(s) activité(s) Strava` : "Strava est à jour");
              else toast("Synchro Strava impossible", { tone: "bad" });
            }}
          >
            <RefreshCw className={cx("h-3.5 w-3.5 text-[#fc5200]", syncing && "animate-spin")} /> Strava
          </Chip>
        )}
      </div>
    </div>
  );
}

function Chip({
  children,
  onClick,
  active,
  tone,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  tone?: "good";
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm font-medium transition active:scale-[0.97]",
        active
          ? "border-transparent bg-good/15 text-good"
          : tone === "good"
            ? "border-good/30 bg-good/[0.07] text-ink hover:bg-good/[0.14]"
            : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink"
      )}
    >
      {children}
    </button>
  );
}

/** Feuille d'actions (bouton + mobile). */
export function QuickActionsSheet({
  open,
  onClose,
  onExpense,
  onIncome,
  onSos,
}: {
  open: boolean;
  onClose: () => void;
  onExpense: () => void;
  onIncome: () => void;
  onSos: () => void;
}) {
  const { habits, todayLog, commitments, bumpCommitment, toggleHabit } = useQuickActions();
  const close = (fn: () => void) => () => {
    onClose();
    fn();
  };

  return (
    <Modal open={open} onClose={onClose} title="Action rapide" subtitle="Un tap, c'est noté." size="sm">
      <div className="space-y-4">
        {commitments.length > 0 && (
          <div className="grid gap-2">
            {commitments.map((c) => {
              const step = quickStepOf(c);
              return (
                <BigAction
                  key={c.id}
                  onClick={close(() => bumpCommitment(c.id))}
                  icon={<Plus className="h-4 w-4" />}
                  label={`+${step} ${unitLabel(step, c.unit)}`.trim()}
                  hint={`${c.label} · ${c.current_value.toLocaleString("fr-FR")} / ${c.target_value.toLocaleString("fr-FR")}`}
                  tone="good"
                />
              );
            })}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {habits.map((h) => {
            const done = Boolean(todayLog?.habits_completed?.[h.id]);
            return (
              <Chip key={h.id} onClick={() => toggleHabit(h.id)} active={done}>
                {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <span className="h-3.5 w-3.5 rounded border border-current opacity-50" />}
                {h.label}
              </Chip>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <BigAction onClick={close(onExpense)} icon={<ArrowDownRight className="h-4 w-4 text-bad" />} label="Dépense" />
          <BigAction onClick={close(onIncome)} icon={<ArrowUpRight className="h-4 w-4 text-good" />} label="Revenu" />
        </div>
        <BigAction onClick={close(onSos)} icon={<LifeBuoy className="h-4 w-4 text-info" />} label="Coup de mou" hint="Relire mes repères" />
      </div>
    </Modal>
  );
}

function BigAction({
  icon,
  label,
  hint,
  onClick,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  hint?: string;
  onClick: () => void;
  tone?: "good";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition active:scale-[0.98]",
        tone === "good" ? "border-good/30 bg-good/[0.07] hover:bg-good/[0.12]" : "border-line bg-canvas/40 hover:border-line-strong"
      )}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.05]">{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block truncate text-[11px] text-muted">{hint}</span>}
      </span>
    </button>
  );
}
