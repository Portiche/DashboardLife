"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  Calendar,
  Check,
  Clock,
  Copy,
  Flame,
  Moon,
  PackageCheck,
  Pause,
  Play,
  Plus,
  RotateCcw,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import {
  computeFinanceMetrics,
  computeHabitStreaks,
  formatJournalMarkdownExport,
} from "@/lib/analytics";
import {
  formatCountdownLabel,
  formatCurrencyEUR,
  formatFullDateFr,
  formatShortDateFr,
  getDaysRemaining,
  parseDateKey,
} from "@/lib/date";
import type { DailyLog } from "@/types/cockpit";
import { QuickTransactionModal } from "./QuickTransactionModal";

type NumericMetricKey = "energy" | "mood" | "clarity" | "stress";

const MENTAL_METRICS: Array<{
  key: NumericMetricKey;
  label: string;
  activeClass: string;
  valueClass: string;
}> = [
  {
    key: "energy",
    label: "Énergie",
    activeClass: "bg-emerald-500 text-[#0B0E14]",
    valueClass: "text-emerald-400",
  },
  {
    key: "mood",
    label: "Moral",
    activeClass: "bg-emerald-400 text-[#0B0E14]",
    valueClass: "text-emerald-300",
  },
  {
    key: "clarity",
    label: "Clarté mentale",
    activeClass: "bg-sky-400 text-[#0B0E14]",
    valueClass: "text-sky-400",
  },
  {
    key: "stress",
    label: "Stress",
    activeClass: "bg-amber-400 text-[#0B0E14]",
    valueClass: "text-amber-400",
  },
];

type QuestionKey =
  | "q_acted_for_self"
  | "q_contacted_loved_one"
  | "q_aligned_with_plan";

const QUESTIONS: Array<{ key: QuestionKey; label: string }> = [
  {
    key: "q_acted_for_self",
    label: "Agi pour moi (plutôt que par réaction) ?",
  },
  {
    key: "q_contacted_loved_one",
    label: "Pris des nouvelles d'un proche / ami ?",
  },
  {
    key: "q_aligned_with_plan",
    label: "Resté aligné avec mon plan ?",
  },
];

export function CockpitOverview() {
  const {
    data,
    hydrated,
    selectedDate,
    todayKey,
    currentLog,
    updateDailyLog,
    updateSettings,
  } = useCockpit();

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [newHabitName, setNewHabitName] = useState("");
  const [copied, setCopied] = useState(false);

  // Integrated Focus Timer for 1-1-1 Bloc Projet
  const defaultMinutes = data.settings.timer_default_minutes || 45;
  const [durationMin, setDurationMin] = useState<number>(defaultMinutes);
  const [secondsLeft, setSecondsLeft] = useState<number>(defaultMinutes * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          updateDailyLog(selectedDate, (log) => ({
            ...log,
            project_block_done: true,
            project_block_minutes: log.project_block_minutes + durationMin,
          }));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, durationMin, selectedDate, updateDailyLog]);

  // Phase & Countdown
  const activePhase =
    data.settings.phases.find((p) => p.id === data.settings.active_phase_id) ??
    data.settings.phases[0];

  const daysRemaining =
    hydrated && activePhase
      ? getDaysRemaining(activePhase.target_date, todayKey)
      : null;

  // Finance Summary
  const financeMetrics = useMemo(
    () =>
      computeFinanceMetrics(
        data.transactions,
        data.settings.finance_initial_balance,
        parseDateKey(todayKey)
      ),
    [data.transactions, data.settings.finance_initial_balance, todayKey]
  );

  const sortedMilestones = useMemo(
    () => [...data.settings.finance_milestones].sort((a, b) => a.target - b.target),
    [data.settings.finance_milestones]
  );

  const activeMilestone =
    sortedMilestones.find((m) => financeMetrics.totalSaved < m.target) ??
    sortedMilestones[sortedMilestones.length - 1];

  const milestonePct = activeMilestone
    ? Math.min(
        100,
        Math.max(0, Math.round((financeMetrics.totalSaved / activeMilestone.target) * 100))
      )
    : 0;

  // Habits & Streaks
  const activeHabits = useMemo(
    () => data.settings.habits.filter((h) => !h.archived),
    [data.settings.habits]
  );

  const streaks = useMemo(
    () => computeHabitStreaks(data.daily_logs, activeHabits, todayKey),
    [data.daily_logs, activeHabits, todayKey]
  );

  const habitsDoneCount = activeHabits.filter(
    (h) => currentLog.habits_completed?.[h.id]
  ).length;

  const rule111Count =
    (currentLog.action_cash_done ? 1 : 0) +
    (currentLog.project_block_done ? 1 : 0) +
    (currentLog.deliverable_done ? 1 : 0);

  const toggleHabit = (habitId: string) => {
    updateDailyLog(selectedDate, (prev) => ({
      ...prev,
      habits_completed: {
        ...prev.habits_completed,
        [habitId]: !prev.habits_completed?.[habitId],
      },
    }));
  };

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newHabitName.trim();
    if (!label) return;
    updateSettings((prev) => ({
      ...prev,
      habits: [...prev.habits, { id: `custom_${Date.now()}`, label }],
    }));
    setNewHabitName("");
  };

  const handleSelectDuration = (mins: number) => {
    setTimerRunning(false);
    setDurationMin(mins);
    setSecondsLeft(mins * 60);
  };

  const handleResetTimer = () => {
    setTimerRunning(false);
    setSecondsLeft(durationMin * 60);
  };

  const handleCompleteSessionNow = () => {
    const elapsedMin = Math.max(
      1,
      Math.round((durationMin * 60 - secondsLeft) / 60) || durationMin
    );
    setTimerRunning(false);
    setSecondsLeft(durationMin * 60);
    updateDailyLog(selectedDate, (log) => ({
      ...log,
      project_block_done: true,
      project_block_minutes: log.project_block_minutes + elapsedMin,
    }));
  };

  const adjustSleepHours = (delta: number) => {
    const current = currentLog.sleep_hours ?? 7.0;
    const next = Math.min(14, Math.max(0, Math.round((current + delta) * 2) / 2));
    updateDailyLog(selectedDate, (prev) => ({ ...prev, sleep_hours: next }));
  };

  const setMetric = (key: NumericMetricKey, val: number) => {
    updateDailyLog(selectedDate, (prev: DailyLog) => ({
      ...prev,
      [key]: prev[key] === val ? null : val,
    }));
  };

  const setQuestion = (key: QuestionKey, val: boolean) => {
    updateDailyLog(selectedDate, (prev: DailyLog) => ({
      ...prev,
      [key]: prev[key] === val ? null : val,
    }));
  };

  const handleCopyMarkdown = async () => {
    const md = formatJournalMarkdownExport(
      currentLog,
      data.settings.habits,
      activePhase?.name
    );
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="space-y-6">
      {/* CARTE 1 : Résumé Cap & Finances */}
      <section className="rounded-2xl border border-white/[0.06] bg-[#121722] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          {/* Cap & J-X */}
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-medium uppercase tracking-widest text-[#8B9BB4]">
                Cap actif
              </span>
              {activePhase && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                    daysRemaining !== null && daysRemaining <= 14
                      ? "bg-amber-500/15 text-amber-300"
                      : "bg-sky-500/15 text-sky-300"
                  }`}
                >
                  <Calendar className="h-3 w-3" />
                  {daysRemaining !== null ? formatCountdownLabel(daysRemaining) : "J-—"}
                </span>
              )}
              {activePhase && (
                <span className="text-xs text-[#8B9BB4] tabular-nums">
                  Échéance {formatShortDateFr(activePhase.target_date)}
                </span>
              )}
            </div>
            <h1 className="truncate text-lg font-semibold tracking-tight text-slate-100 sm:text-xl">
              {activePhase?.name ?? "Phase active"}
            </h1>
            {activePhase?.subtitle && (
              <p className="text-xs text-[#8B9BB4]">{activePhase.subtitle}</p>
            )}
          </div>

          {/* Solde + Bouton + Mouvement */}
          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <div className="sm:text-right">
              <p className="text-[11px] font-medium uppercase tracking-widest text-[#8B9BB4]">
                Solde épargné
              </p>
              <p className="mt-0.5 font-mono text-3xl font-semibold tracking-tight tabular-nums text-emerald-400">
                {formatCurrencyEUR(financeMetrics.totalSaved)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTxModalOpen(true)}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#0B0E14] transition hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              <span>Mouvement</span>
            </button>
          </div>
        </div>

        {/* Fine Progress Bar toward active milestone */}
        {activeMilestone && (
          <div className="mt-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#8B9BB4]">
                Objectif :{" "}
                <span className="font-medium text-slate-200">
                  {activeMilestone.label}
                </span>{" "}
                <span className="font-mono tabular-nums text-[#8B9BB4]">
                  ({formatCurrencyEUR(activeMilestone.target)})
                </span>
              </span>
              <div className="flex items-center gap-3 font-mono tabular-nums">
                {financeMetrics.savingsRate !== null && (
                  <span className="text-[#8B9BB4]">
                    Épargne mois :{" "}
                    <span
                      className={
                        financeMetrics.savingsRate >= 0
                          ? "text-emerald-400"
                          : "text-rose-400"
                      }
                    >
                      {financeMetrics.savingsRate} %
                    </span>
                  </span>
                )}
                <span className="font-semibold text-emerald-400">
                  {milestonePct} %
                </span>
              </div>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-500"
                style={{ width: `${milestonePct}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* CARTE 2 : Exécution du jour (Habitudes + 1-1-1 réunies) */}
      <section className="rounded-2xl border border-white/[0.06] bg-[#121722] p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Colonne gauche : Habitudes quotidiennes */}
          <div className="lg:col-span-5">
            <div className="mb-3.5 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">
                Habitudes quotidiennes
              </h2>
              <span className="rounded-full bg-white/[0.05] px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-emerald-400">
                {habitsDoneCount}/{activeHabits.length}
              </span>
            </div>

            <div className="space-y-2">
              {activeHabits.map((habit) => {
                const checked = Boolean(currentLog.habits_completed?.[habit.id]);
                const st = streaks[habit.id] ?? { current: 0, best: 0, completed30d: 0 };
                return (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() => toggleHabit(habit.id)}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition ${
                      checked
                        ? "bg-emerald-500/12 text-emerald-100"
                        : "bg-white/[0.025] text-slate-200 hover:bg-white/[0.05]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition ${
                          checked
                            ? "bg-emerald-400 text-[#0B0E14]"
                            : "border border-white/15 bg-[#0B0E14] text-transparent"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                      <span className="truncate text-sm font-medium">{habit.label}</span>
                    </span>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-xs font-medium tabular-nums ${
                        st.current > 0
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-white/[0.04] text-[#8B9BB4]"
                      }`}
                    >
                      <Flame className="h-3 w-3" />
                      {st.current}j
                    </span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleAddHabit} className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={newHabitName}
                onChange={(e) => setNewHabitName(e.target.value)}
                placeholder="+ Ajouter une habitude..."
                className="min-w-0 flex-1 rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3 py-2 text-xs text-slate-200 placeholder-[#8B9BB4]/50 outline-none focus:border-emerald-500/50"
              />
              <button
                type="submit"
                aria-label="Ajouter une habitude"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.04] text-emerald-300 transition hover:bg-white/[0.08]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* Colonne droite : Règle 1-1-1 */}
          <div className="lg:col-span-7 lg:border-l lg:border-white/[0.06] lg:pl-6">
            <div className="mb-3.5 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">
                Règle d&apos;exécution 1-1-1
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums ${
                  rule111Count === 3
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-sky-500/15 text-sky-300"
                }`}
              >
                {rule111Count}/3
              </span>
            </div>

            <div className="space-y-3">
              {/* 1. Action Cash */}
              <div
                className={`rounded-xl p-3 transition ${
                  currentLog.action_cash_done ? "bg-emerald-500/10" : "bg-white/[0.025]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      updateDailyLog(selectedDate, (prev) => ({
                        ...prev,
                        action_cash_done: !prev.action_cash_done,
                      }))
                    }
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition ${
                      currentLog.action_cash_done
                        ? "bg-emerald-400 text-[#0B0E14]"
                        : "border border-white/15 bg-[#0B0E14] text-transparent hover:border-emerald-400/50"
                    }`}
                    aria-label="Valider Action Cash"
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <span className="mb-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                      <Banknote className="h-3 w-3" />
                      1. Action Cash
                    </span>
                    <input
                      type="text"
                      value={currentLog.action_cash}
                      onChange={(e) =>
                        updateDailyLog(selectedDate, (prev) => ({
                          ...prev,
                          action_cash: e.target.value,
                        }))
                      }
                      placeholder="Ce qui génère ou sécurise du revenu..."
                      className="w-full bg-transparent text-sm text-slate-100 placeholder-[#8B9BB4]/50 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Bloc Projet + Minuteur */}
              <div
                className={`rounded-xl p-3 transition ${
                  currentLog.project_block_done ? "bg-sky-500/10" : "bg-white/[0.025]"
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      updateDailyLog(selectedDate, (prev) => ({
                        ...prev,
                        project_block_done: !prev.project_block_done,
                      }))
                    }
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition ${
                      currentLog.project_block_done
                        ? "bg-sky-400 text-[#0B0E14]"
                        : "border border-white/15 bg-[#0B0E14] text-transparent hover:border-sky-400/50"
                    }`}
                    aria-label="Valider Bloc Projet"
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                        <Clock className="h-3 w-3" />
                        2. Bloc Projet ·{" "}
                        <span className="tabular-nums">
                          {currentLog.project_block_minutes}m
                        </span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold tabular-nums text-sky-300">
                          {mm}:{ss}
                        </span>
                        {[25, 45, 60].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => handleSelectDuration(m)}
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition ${
                              durationMin === m
                                ? "bg-sky-500/20 text-sky-300"
                                : "text-[#8B9BB4] hover:text-slate-200"
                            }`}
                          >
                            {m}m
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setTimerRunning((r) => !r)}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-sky-500/20 text-sky-300 hover:bg-sky-500/30"
                          title={timerRunning ? "Pause" : "Démarrer"}
                        >
                          {timerRunning ? (
                            <Pause className="h-3 w-3" />
                          ) : (
                            <Play className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={handleResetTimer}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#8B9BB4] hover:bg-white/[0.06] hover:text-slate-200"
                          title="Réinitialiser"
                        >
                          <RotateCcw className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={handleCompleteSessionNow}
                          className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                          title="Enregistrer le bloc"
                        >
                          +Log
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={currentLog.project_block}
                      onChange={(e) =>
                        updateDailyLog(selectedDate, (prev) => ({
                          ...prev,
                          project_block: e.target.value,
                        }))
                      }
                      placeholder="Session de travail ciblée..."
                      className="w-full bg-transparent text-sm text-slate-100 placeholder-[#8B9BB4]/50 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Livrable Fait > Parfait */}
              <div
                className={`rounded-xl p-3 transition ${
                  currentLog.deliverable_done ? "bg-cyan-500/10" : "bg-white/[0.025]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      updateDailyLog(selectedDate, (prev) => ({
                        ...prev,
                        deliverable_done: !prev.deliverable_done,
                      }))
                    }
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition ${
                      currentLog.deliverable_done
                        ? "bg-cyan-400 text-[#0B0E14]"
                        : "border border-white/15 bg-[#0B0E14] text-transparent hover:border-cyan-400/50"
                    }`}
                    aria-label="Valider Livrable"
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <span className="mb-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                      <PackageCheck className="h-3 w-3" />
                      3. Livrable « Fait &gt; Parfait »
                    </span>
                    <input
                      type="text"
                      value={currentLog.deliverable}
                      onChange={(e) =>
                        updateDailyLog(selectedDate, (prev) => ({
                          ...prev,
                          deliverable: e.target.value,
                        }))
                      }
                      placeholder="1 tâche concrète finalisée et sortie aujourd'hui..."
                      className="w-full bg-transparent text-sm text-slate-100 placeholder-[#8B9BB4]/50 outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CARTE 3 : Check-in Rapide du Soir */}
      <section className="rounded-2xl border border-white/[0.06] bg-[#121722] p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Check-in rapide du soir
            </h2>
            <p className="text-xs capitalize text-[#8B9BB4]">
              {formatFullDateFr(selectedDate)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyMarkdown()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.08] hover:text-cyan-300"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copié en Markdown</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Exporter Markdown</span>
              </>
            )}
          </button>
        </div>

        {/* Sommeil + 4 sélecteurs numériques 1-10 */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Sommeil compact */}
          <div className="rounded-xl bg-white/[0.025] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B9BB4]">
                <Moon className="h-3.5 w-3.5 text-sky-400" />
                Sommeil & Coucher
              </span>
              <span className="font-mono text-sm font-semibold tabular-nums text-sky-400">
                {currentLog.sleep_hours !== null ? `${currentLog.sleep_hours} h` : "—"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => adjustSleepHours(-0.5)}
                className="flex h-10 w-12 items-center justify-center rounded-xl bg-[#0B0E14] font-mono text-xs font-semibold tabular-nums text-slate-200 transition hover:bg-white/[0.06]"
              >
                -0.5
              </button>
              <input
                type="number"
                min="0"
                max="16"
                step="0.5"
                value={currentLog.sleep_hours ?? ""}
                onChange={(e) => {
                  const v = e.target.value === "" ? null : Number(e.target.value);
                  updateDailyLog(selectedDate, (prev) => ({
                    ...prev,
                    sleep_hours: v !== null && !Number.isNaN(v) ? v : null,
                  }));
                }}
                placeholder="7.5"
                className="h-10 min-w-[70px] flex-1 rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3 text-center font-mono text-sm tabular-nums text-slate-100 outline-none focus:border-sky-500/60"
              />
              <button
                type="button"
                onClick={() => adjustSleepHours(0.5)}
                className="flex h-10 w-12 items-center justify-center rounded-xl bg-[#0B0E14] font-mono text-xs font-semibold tabular-nums text-slate-200 transition hover:bg-white/[0.06]"
              >
                +0.5
              </button>
              <input
                type="time"
                aria-label="Heure de coucher"
                value={currentLog.bedtime || "23:15"}
                onChange={(e) =>
                  updateDailyLog(selectedDate, (prev) => ({
                    ...prev,
                    bedtime: e.target.value,
                  }))
                }
                className="h-10 rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3 font-mono text-xs tabular-nums text-slate-200 outline-none focus:border-sky-500/60"
              />
            </div>
          </div>

          {/* Énergie, Moral, Clarté, Stress en sélecteurs 1-10 */}
          {MENTAL_METRICS.map((m) => {
            const currentVal = currentLog[m.key];
            return (
              <div key={m.key} className="rounded-xl bg-white/[0.025] p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#8B9BB4]">{m.label}</span>
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${m.valueClass}`}
                  >
                    {currentVal !== null ? `${currentVal}/10` : "—"}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => {
                    const active = currentVal === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setMetric(m.key, val)}
                        className={`h-9 rounded-lg font-mono text-xs font-semibold tabular-nums transition ${
                          active
                            ? m.activeClass
                            : "bg-[#0B0E14] text-[#8B9BB4] hover:bg-white/[0.06] hover:text-slate-100"
                        }`}
                      >
                        {val}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* 3 Questions Oui/Non en pilules compactes + Note courte */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-6">
            {QUESTIONS.map((q) => {
              const ans = currentLog[q.key];
              return (
                <div
                  key={q.key}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.025] px-3.5 py-2.5"
                >
                  <span className="text-xs font-medium text-slate-200 sm:text-[13px]">
                    {q.label}
                  </span>
                  <div className="flex shrink-0 items-center gap-1 rounded-full bg-[#0B0E14] p-0.5">
                    <button
                      type="button"
                      onClick={() => setQuestion(q.key, true)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        ans === true
                          ? "bg-emerald-500 text-[#0B0E14]"
                          : "text-[#8B9BB4] hover:text-slate-100"
                      }`}
                    >
                      Oui
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuestion(q.key, false)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        ans === false
                          ? "bg-rose-500/90 text-white"
                          : "text-[#8B9BB4] hover:text-slate-100"
                      }`}
                    >
                      Non
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-6">
            <textarea
              rows={4}
              value={currentLog.evening_note}
              onChange={(e) =>
                updateDailyLog(selectedDate, (prev) => ({
                  ...prev,
                  evening_note: e.target.value,
                }))
              }
              placeholder="Note courte du soir (3 lignes suffisent)..."
              className="h-full min-h-[120px] w-full resize-none rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3.5 py-3 text-sm leading-relaxed text-slate-100 placeholder-[#8B9BB4]/50 outline-none focus:border-sky-500/50"
            />
          </div>
        </div>
      </section>

      <QuickTransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
      />
    </div>
  );
}
