"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Banknote,
  Check,
  ClipboardCopy,
  Flame,
  Hammer,
  Minus,
  Moon,
  PackageCheck,
  Pause,
  Play,
  Plus,
  Quote,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Sunrise,
  Timer,
  X,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { useFocusTimer } from "@/context/FocusTimerContext";
import {
  computeDailyDisciplineScore,
  computeDisciplineStreak,
  computeHabitStreaks,
  DISCIPLINE_THRESHOLD_PCT,
  formatJournalMarkdownExport,
} from "@/lib/analytics";
import { formatCountdownLabel, formatShortDateFr, getDaysRemaining } from "@/lib/date";
import type { CockpitTab, DailyLog } from "@/types/cockpit";
import {
  Badge,
  Button,
  Card,
  CheckRow,
  cx,
  IconButton,
  inputClass,
  ProgressBar,
  Ring,
  ScalePicker,
  scoreTone,
  Segmented,
  TextArea,
  YesNo,
} from "./ui";

type Props = {
  onNavigate: (tab: CockpitTab, anchor?: string) => void;
  onAddTransaction: () => void;
};

type QuestionKey = "q_acted_for_self" | "q_contacted_loved_one" | "q_aligned_with_plan";
const QUESTIONS: Array<{ key: QuestionKey; label: string }> = [
  { key: "q_acted_for_self", label: "J'ai agi pour moi, pas par réaction" },
  { key: "q_aligned_with_plan", label: "Je suis resté aligné avec mon plan" },
  { key: "q_contacted_loved_one", label: "J'ai pris des nouvelles d'un proche" },
];

function greeting(hour: number) {
  if (hour < 5) return "Bonne nuit";
  if (hour < 12) return "Bonjour";
  if (hour < 18) return "Bon après-midi";
  return "Bonsoir";
}

/** Horloge rafraîchie chaque minute (0 avant l'hydratation, pour un rendu SSR stable). */
function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    queueMicrotask(tick);
    const id = setInterval(tick, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function TodayView({ onNavigate }: Props) {
  const now = useNow();
  const { data, hydrated, selectedDate, todayKey, currentLog, updateDailyLog } = useCockpit();
  const isToday = selectedDate === todayKey;

  const activeHabits = useMemo(() => data.settings.habits.filter((h) => !h.archived), [data.settings.habits]);
  const score = computeDailyDisciplineScore(currentLog, activeHabits);
  const streak = useMemo(
    () => computeDisciplineStreak(data.daily_logs, data.settings.habits, todayKey),
    [data.daily_logs, data.settings.habits, todayKey]
  );

  const phase =
    data.settings.phases.find((p) => p.id === data.settings.active_phase_id) ?? data.settings.phases[0];
  const daysLeft = hydrated && phase ? getDaysRemaining(phase.target_date, todayKey) : null;

  const patch = (p: Partial<DailyLog>) => updateDailyLog(selectedDate, (prev) => ({ ...prev, ...p }));

  // Étapes du jour
  const rule111 =
    Number(currentLog.action_cash_done) + Number(currentLog.project_block_done) + Number(currentLog.deliverable_done);
  const habitsDone = activeHabits.filter((h) => currentLog.habits_completed?.[h.id]).length;
  const steps = [
    {
      id: "morning",
      label: "Matin",
      done: currentLog.sleep_hours !== null && currentLog.energy !== null,
      todo: "Note ton sommeil et ton énergie",
    },
    {
      id: "execution",
      label: "1-1-1",
      done: rule111 === 3,
      todo:
        !currentLog.action_cash && !currentLog.project_block && !currentLog.deliverable
          ? "Définis tes 3 actions du jour"
          : "Termine tes actions 1-1-1",
    },
    {
      id: "habits",
      label: "Habitudes",
      done: activeHabits.length > 0 && habitsDone === activeHabits.length,
      todo: "Coche tes habitudes",
    },
    {
      id: "evening",
      label: "Soir",
      done: currentLog.mood !== null && currentLog.stress !== null && currentLog.clarity !== null,
      todo: "Fais ton bilan du soir",
    },
  ];
  const nextStep = steps.find((s) => !s.done);

  const pendingUnlocked = data.impulse_decisions.filter(
    (d) => d.status === "pending" && now > 0 && new Date(d.unlock_at).getTime() <= now
  ).length;
  const dueProjects = data.projects.filter((p) => {
    if (p.status !== "active" || !p.deadline || !hydrated) return false;
    const d = getDaysRemaining(p.deadline, todayKey);
    return d <= 7;
  });

  const hour = now > 0 ? new Date(now).getHours() : 9;
  const tone = scoreTone(score.completedCount === 0 ? null : score.scorePct);

  return (
    <div className="space-y-5">
      {/* ------------------------------------------------------------ HERO */}
      <section className="animate-fade-up overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-surface-2 via-surface to-surface">
        <div className="grid gap-6 p-5 sm:p-6 md:grid-cols-[auto_1fr] md:items-center">
          <div className="flex items-center gap-5">
            <Ring value={score.scorePct} size={128} stroke={11} tone={tone === "neutral" ? "good" : tone}>
              <span className="font-mono text-3xl font-semibold tabular-nums tracking-tight">{score.scorePct}</span>
              <span className="-mt-0.5 text-[11px] text-muted">
                {score.completedCount}/{score.totalCount} faits
              </span>
            </Ring>
            <div className="space-y-2 md:hidden">
              <StreakBadge current={streak.current} validated={streak.todayValidated} />
              {phase && daysLeft !== null && (
                <Badge tone={daysLeft <= 14 ? "warn" : "info"}>
                  {formatCountdownLabel(daysLeft)} · {phase.name.split(":")[0]}
                </Badge>
              )}
            </div>
          </div>

          <div className="min-w-0 space-y-4">
            <div>
              <p className="text-sm text-muted">
                {isToday ? `${greeting(hour)}.` : `Tu consultes le ${formatShortDateFr(selectedDate)}.`}{" "}
                {score.scorePct >= 100
                  ? "Journée parfaite. Respect."
                  : score.scorePct >= DISCIPLINE_THRESHOLD_PCT
                    ? "Journée validée, continue comme ça."
                    : isToday
                      ? `Encore ${Math.max(0, Math.ceil((DISCIPLINE_THRESHOLD_PCT / 100) * score.totalCount) - score.completedCount)} action(s) pour valider ta journée.`
                      : "Tu peux encore compléter cette journée."}
              </p>
              {data.settings.vision ? (
                <p className="mt-2 flex gap-2 text-[15px] font-medium leading-snug text-ink">
                  <Quote className="mt-0.5 h-4 w-4 shrink-0 text-good" />
                  {data.settings.vision}
                </p>
              ) : (
                <p className="mt-2 text-xs text-faint">
                  Astuce : écris ton « pourquoi » dans les Paramètres, il s&apos;affichera ici chaque jour.
                </p>
              )}
            </div>

            <div className="hidden flex-wrap items-center gap-2 md:flex">
              <StreakBadge current={streak.current} validated={streak.todayValidated} />
              {phase && daysLeft !== null && (
                <button type="button" onClick={() => onNavigate("goals")}>
                  <Badge tone={daysLeft <= 14 ? "warn" : "info"}>
                    {formatCountdownLabel(daysLeft)} · {phase.name}
                  </Badge>
                </button>
              )}
              <Badge tone="neutral">Record : {streak.best} j</Badge>
            </div>

            {/* Étapes */}
            <div className="grid grid-cols-4 gap-1.5">
              {steps.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() =>
                    document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" })
                  }
                  className="group text-left"
                >
                  <div
                    className={cx(
                      "h-1 rounded-full transition",
                      s.done ? "bg-good" : nextStep?.id === s.id ? "bg-white/25" : "bg-white/[0.07]"
                    )}
                  />
                  <span
                    className={cx(
                      "mt-1.5 flex items-center gap-1 text-[11px] font-medium",
                      s.done ? "text-good" : "text-muted group-hover:text-ink"
                    )}
                  >
                    {s.done && <Check className="h-3 w-3" strokeWidth={3} />}
                    {s.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {(nextStep || pendingUnlocked > 0 || dueProjects.length > 0) && (
          <div className="flex flex-col divide-y divide-line border-t border-line bg-canvas/30 text-xs sm:flex-row sm:divide-x sm:divide-y-0">
            {nextStep && (
              <button
                type="button"
                onClick={() =>
                  document.getElementById(nextStep.id)?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
                className="flex flex-1 items-center gap-2 px-5 py-3 text-left text-ink transition hover:bg-white/[0.03] sm:px-6"
              >
                <ArrowRight className="h-3.5 w-3.5 text-good" />
                <span className="text-muted">Prochaine étape :</span>
                <span className="font-medium">{nextStep.todo}</span>
              </button>
            )}
            {pendingUnlocked > 0 && (
              <button
                type="button"
                onClick={() => onNavigate("goals", "sas")}
                className="flex items-center gap-2 px-5 py-3 text-warn transition hover:bg-white/[0.03] sm:px-6"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                {pendingUnlocked} décision(s) à trancher
              </button>
            )}
            {dueProjects.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate("goals", "projects")}
                className="flex items-center gap-2 px-5 py-3 text-warn transition hover:bg-white/[0.03] sm:px-6"
              >
                <Flame className="h-3.5 w-3.5" />
                {dueProjects.length} échéance(s) projet ≤ 7 j
              </button>
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* ---------------------------------------------------------- MATIN */}
        <Card
          id="morning"
          icon={<Sunrise className="h-4 w-4" />}
          title="Check-in du matin"
          subtitle="30 secondes pour savoir dans quel état tu attaques."
          action={steps[0].done ? <Badge tone="good"><Check className="h-3 w-3" />Fait</Badge> : null}
        >
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="mb-1.5 text-xs font-medium text-muted">Sommeil</p>
                <div className="flex h-11 items-center justify-between rounded-xl border border-line bg-canvas/60 px-1">
                  <IconButton
                    label="Moins 30 min"
                    onClick={() =>
                      patch({ sleep_hours: Math.max(0, Math.round(((currentLog.sleep_hours ?? 7) - 0.5) * 2) / 2) })
                    }
                  >
                    <Minus className="h-4 w-4" />
                  </IconButton>
                  <span className="font-mono text-lg font-semibold tabular-nums">
                    {currentLog.sleep_hours ?? "—"}
                    <span className="ml-0.5 text-xs font-normal text-muted">h</span>
                  </span>
                  <IconButton
                    label="Plus 30 min"
                    onClick={() =>
                      patch({ sleep_hours: Math.min(14, Math.round(((currentLog.sleep_hours ?? 6.5) + 0.5) * 2) / 2) })
                    }
                  >
                    <Plus className="h-4 w-4" />
                  </IconButton>
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-medium text-muted">Coucher (veille)</p>
                <input
                  type="time"
                  value={currentLog.bedtime}
                  onChange={(e) => patch({ bedtime: e.target.value })}
                  className={cx(inputClass, "h-11 font-mono")}
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-muted">Énergie</span>
                <span className="font-mono tabular-nums text-good">{currentLog.energy ?? "—"}/10</span>
              </div>
              <ScalePicker value={currentLog.energy} onChange={(v) => patch({ energy: v })} tone="good" />
            </div>

            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">Intention du jour</p>
              <input
                value={currentLog.intention}
                onChange={(e) => patch({ intention: e.target.value })}
                placeholder="Ex. : Calme, focus, une chose à la fois."
                className={inputClass}
              />
            </div>
          </div>
        </Card>

        {/* ---------------------------------------------------------- 1-1-1 */}
        <ExecutionCard />

        {/* ---------------------------------------------------------- HABITS */}
        <HabitsCard />

        {/* ---------------------------------------------------------- FOCUS */}
        <FocusCard />

        {/* ---------------------------------------------------------- SOIR */}
        <EveningCard />
      </div>
    </div>
  );
}

function StreakBadge({ current, validated }: { current: number; validated: boolean }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums",
        current > 0 ? "bg-warn/12 text-warn" : "bg-white/[0.05] text-muted"
      )}
      title={`Jours consécutifs avec un score ≥ ${DISCIPLINE_THRESHOLD_PCT} %`}
    >
      <Flame className={cx("h-3.5 w-3.5", current > 0 && "fill-warn/30")} />
      {current} jour{current > 1 ? "s" : ""} de suite
      {!validated && current > 0 && <span className="font-normal text-warn/70">· à valider</span>}
    </span>
  );
}

/* =========================================================== Exécution */

function ExecutionCard() {
  const { data, selectedDate, currentLog, updateDailyLog } = useCockpit();
  const patch = (p: Partial<DailyLog>) => updateDailyLog(selectedDate, (prev) => ({ ...prev, ...p }));

  const activeProjects = data.projects.filter((p) => p.status === "active" && p.next_step);
  const count =
    Number(currentLog.action_cash_done) + Number(currentLog.project_block_done) + Number(currentLog.deliverable_done);

  const items: Array<{
    key: "action_cash" | "project_block" | "deliverable";
    doneKey: "action_cash_done" | "project_block_done" | "deliverable_done";
    label: string;
    hint: string;
    icon: React.ReactNode;
    placeholder: string;
  }> = [
    {
      key: "action_cash",
      doneKey: "action_cash_done",
      label: "Action cash",
      hint: "Ce qui rapporte de l'argent",
      icon: <Banknote className="h-4 w-4" />,
      placeholder: "Relancer 2 prospects…",
    },
    {
      key: "project_block",
      doneKey: "project_block_done",
      label: "Bloc projet",
      hint: "Travail profond sur un projet",
      icon: <Hammer className="h-4 w-4" />,
      placeholder: "Avancer la page de vente…",
    },
    {
      key: "deliverable",
      doneKey: "deliverable_done",
      label: "Livrable",
      hint: "Fait > parfait",
      icon: <PackageCheck className="h-4 w-4" />,
      placeholder: "Envoyer la proposition…",
    },
  ];

  return (
    <Card
      id="execution"
      icon={<Sparkles className="h-4 w-4" />}
      title="Règle 1-1-1"
      subtitle="1 action cash, 1 bloc projet, 1 livrable. Rien de plus, rien de moins."
      action={<Badge tone={count === 3 ? "good" : "neutral"}>{count}/3</Badge>}
    >
      <div className="space-y-3">
        {items.map((item) => {
          const done = currentLog[item.doneKey];
          return (
            <div
              key={item.key}
              className={cx(
                "rounded-xl border p-3 transition",
                done ? "border-transparent bg-good/[0.07]" : "border-line bg-canvas/40"
              )}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={done}
                  aria-label={`${item.label} terminé`}
                  onClick={() => patch({ [item.doneKey]: !done } as Partial<DailyLog>)}
                  className={cx(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition active:scale-95",
                    done ? "animate-pop border-transparent bg-good text-canvas" : "border-line-strong text-muted hover:text-ink"
                  )}
                >
                  {done ? <Check className="h-4 w-4" strokeWidth={3} /> : item.icon}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs font-semibold text-ink">{item.label}</span>
                    <span className="truncate text-[11px] text-faint">{item.hint}</span>
                  </div>
                  <input
                    value={currentLog[item.key]}
                    onChange={(e) => patch({ [item.key]: e.target.value } as Partial<DailyLog>)}
                    placeholder={item.placeholder}
                    className={cx(
                      "mt-0.5 w-full bg-transparent text-sm outline-none placeholder:text-faint",
                      done ? "text-ink/60 line-through decoration-faint" : "text-ink"
                    )}
                  />
                </div>
              </div>
              {item.key === "project_block" && !currentLog.project_block && activeProjects.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 pl-12">
                  {activeProjects.slice(0, 3).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => patch({ project_block: `${p.name} : ${p.next_step}` })}
                      className="max-w-full truncate rounded-full border border-line px-2.5 py-1 text-[11px] text-muted transition hover:border-line-strong hover:text-ink"
                    >
                      + {p.next_step}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ============================================================ Habitudes */

function HabitsCard() {
  const { data, selectedDate, todayKey, currentLog, updateDailyLog, updateSettings } = useCockpit();
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");

  const activeHabits = useMemo(() => data.settings.habits.filter((h) => !h.archived), [data.settings.habits]);
  const streaks = useMemo(
    () => computeHabitStreaks(data.daily_logs, activeHabits, todayKey),
    [data.daily_logs, activeHabits, todayKey]
  );
  const done = activeHabits.filter((h) => currentLog.habits_completed?.[h.id]).length;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const l = label.trim();
    if (!l) return;
    updateSettings((prev) => ({ ...prev, habits: [...prev.habits, { id: `custom_${Date.now()}`, label: l }] }));
    setLabel("");
    setAdding(false);
  };

  return (
    <Card
      id="habits"
      icon={<Flame className="h-4 w-4" />}
      title="Habitudes"
      subtitle="Les petites victoires qui font les grandes trajectoires."
      action={<Badge tone={done === activeHabits.length && done > 0 ? "good" : "neutral"}>{done}/{activeHabits.length}</Badge>}
    >
      <div className="space-y-2">
        {activeHabits.map((h) => {
          const checked = Boolean(currentLog.habits_completed?.[h.id]);
          const st = streaks[h.id];
          return (
            <CheckRow
              key={h.id}
              checked={checked}
              onToggle={() =>
                updateDailyLog(selectedDate, (prev) => ({
                  ...prev,
                  habits_completed: { ...prev.habits_completed, [h.id]: !prev.habits_completed?.[h.id] },
                }))
              }
              label={h.label}
              meta={
                st && st.current > 0 ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-warn">
                    <Flame className="h-3 w-3" />
                    {st.current}
                  </span>
                ) : (
                  <span className="font-mono text-[11px] tabular-nums text-faint">{st?.completed30d ?? 0}/30</span>
                )
              }
            />
          );
        })}

        {adding ? (
          <form onSubmit={add} className="flex gap-2">
            <input
              autoFocus
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ex. : 10 pages de lecture"
              className={inputClass}
              onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
            />
            <Button type="submit" variant="primary">
              Ajouter
            </Button>
            <IconButton label="Annuler" onClick={() => setAdding(false)} className="h-10 w-10">
              <X className="h-4 w-4" />
            </IconButton>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs text-faint transition hover:bg-white/[0.03] hover:text-muted"
          >
            <Plus className="h-3.5 w-3.5" />
            Nouvelle habitude
          </button>
        )}
      </div>
    </Card>
  );
}

/* ================================================================ Focus */

function FocusCard() {
  const { selectedDate, currentLog } = useCockpit();
  const t = useFocusTimer();
  const mm = String(Math.floor(t.secondsLeft / 60)).padStart(2, "0");
  const ss = String(t.secondsLeft % 60).padStart(2, "0");
  const pct = ((t.durationMin * 60 - t.secondsLeft) / (t.durationMin * 60)) * 100;

  return (
    <Card
      id="focus"
      icon={<Timer className="h-4 w-4" />}
      title="Session focus"
      subtitle="Lance un bloc sans distraction. Il valide ton bloc projet à la fin."
      action={
        <Badge tone="focus">
          {currentLog.project_block_minutes} min aujourd&apos;hui
        </Badge>
      }
    >
      <div className="flex flex-col items-center gap-5">
        <Ring value={t.started ? pct : 0} size={148} stroke={8} tone="focus">
          <span className="font-mono text-3xl font-semibold tabular-nums tracking-tight">
            {mm}:{ss}
          </span>
          <span className="text-[11px] text-muted">{t.running ? "en cours" : t.started ? "en pause" : "prêt"}</span>
        </Ring>
        <div className="w-full flex-1 space-y-3">
          <Segmented
            className="w-full"
            value={String(t.durationMin)}
            onChange={(v) => t.setDuration(Number(v))}
            options={[25, 45, 60, 90].map((m) => ({ value: String(m), label: `${m} min` }))}
          />
          <div className="flex gap-2">
            {t.running ? (
              <Button variant="secondary" className="flex-1" onClick={t.pause}>
                <Pause className="h-4 w-4" /> Pause
              </Button>
            ) : (
              <Button variant="primary" className="flex-1" onClick={() => t.start(selectedDate)}>
                <Play className="h-4 w-4" /> {t.started ? "Reprendre" : "Démarrer"}
              </Button>
            )}
            <IconButton label="Réinitialiser" onClick={t.reset} disabled={!t.started} className="h-10 w-10 border border-line">
              <RotateCcw className="h-4 w-4" />
            </IconButton>
          </div>
          {t.started && (
            <button
              type="button"
              onClick={t.finishNow}
              className="w-full text-center text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
            >
              Terminer maintenant et compter le temps passé
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}

/* ================================================================= Soir */

function EveningCard() {
  const { data, selectedDate, currentLog, updateDailyLog } = useCockpit();
  const [copied, setCopied] = useState(false);
  const patch = (p: Partial<DailyLog>) => updateDailyLog(selectedDate, (prev) => ({ ...prev, ...p }));
  const phase = data.settings.phases.find((p) => p.id === data.settings.active_phase_id);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(formatJournalMarkdownExport(currentLog, data.settings.habits, phase?.name));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard indisponible */
    }
  };

  const metrics: Array<{ key: "mood" | "clarity" | "stress"; label: string; tone: "good" | "info" | "warn"; hint: string }> = [
    { key: "mood", label: "Moral", tone: "good", hint: "" },
    { key: "clarity", label: "Clarté mentale", tone: "info", hint: "" },
    { key: "stress", label: "Stress", tone: "warn", hint: "plus bas = mieux" },
  ];

  return (
    <Card
      id="evening"
      className="lg:col-span-2"
      icon={<Moon className="h-4 w-4" />}
      title="Bilan du soir"
      subtitle="2 minutes pour fermer la journée proprement et apprendre de toi."
      action={
        <Button size="sm" variant="ghost" onClick={() => void copy()}>
          {copied ? <Check className="h-3.5 w-3.5 text-good" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{copied ? "Copié" : "Copier en Markdown"}</span>
        </Button>
      }
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          {metrics.map((m) => (
            <div key={m.key}>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-muted">
                  {m.label} {m.hint && <span className="font-normal text-faint">· {m.hint}</span>}
                </span>
                <span className="font-mono tabular-nums text-ink">{currentLog[m.key] ?? "—"}/10</span>
              </div>
              <ScalePicker value={currentLog[m.key]} onChange={(v) => patch({ [m.key]: v })} tone={m.tone} />
            </div>
          ))}

          <div className="space-y-2 pt-1">
            {QUESTIONS.map((q) => (
              <div key={q.key} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/40 px-3.5 py-2.5">
                <span className="text-sm text-ink">{q.label}</span>
                <YesNo value={currentLog[q.key]} onChange={(v) => patch({ [q.key]: v })} />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted">🏆 Victoire du jour</p>
            <input
              value={currentLog.win}
              onChange={(e) => patch({ win: e.target.value })}
              placeholder="Même petite. Surtout petite."
              className={inputClass}
            />
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted">🙏 Gratitude</p>
            <input
              value={currentLog.gratitude}
              onChange={(e) => patch({ gratitude: e.target.value })}
              placeholder="Une chose pour laquelle tu es reconnaissant"
              className={inputClass}
            />
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted">Note libre</p>
            <TextArea
              rows={5}
              value={currentLog.evening_note}
              onChange={(e) => patch({ evening_note: e.target.value })}
              placeholder="Ce qui a marché, ce qui a coincé, ce que tu changes demain…"
            />
          </div>
          {currentLog.intention && (
            <div className="rounded-xl border border-line bg-canvas/40 p-3 text-xs text-muted">
              Ton intention ce matin : <span className="text-ink">« {currentLog.intention} »</span>. L&apos;as-tu tenue ?
            </div>
          )}
        </div>
      </div>
      <ProgressBar
        className="mt-6"
        tone="good"
        value={
          ([currentLog.mood, currentLog.clarity, currentLog.stress].filter((v) => v !== null).length +
            QUESTIONS.filter((q) => currentLog[q.key] !== null).length +
            (currentLog.win ? 1 : 0)) *
          (100 / 7)
        }
      />
    </Card>
  );
}
