"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ClipboardCopy,
  Compass as CompassIcon,
  Flame,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  Quote,
  RotateCcw,
  ShieldAlert,
  Sun,
  Sunrise,
  Timer,
  X,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { useFocusTimer } from "@/context/FocusTimerContext";
import {
  allPrioritiesDone,
  computeDailyDisciplineScore,
  computeDisciplineStreak,
  computeHabitStreaks,
  DISCIPLINE_THRESHOLD_PCT,
  formatJournalMarkdownExport,
  getDefinedPriorities,
} from "@/lib/analytics";
import { addDays, formatShortDateFr } from "@/lib/date";
import { computeMissionProgress } from "@/lib/compass";
import { CommitmentsQuick } from "./CompassCards";
import { QuickActionsBar } from "./QuickActions";
import type { CockpitTab, DailyLog } from "@/types/cockpit";
import {
  Badge,
  Button,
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
  onOpenSos: () => void;
  onExpense: () => void;
  onIncome: () => void;
};

type Moment = "morning" | "day" | "evening";

type QuestionKey = "q_acted_for_self" | "q_contacted_loved_one" | "q_aligned_with_plan";
const QUESTIONS: Array<{ key: QuestionKey; label: string }> = [
  { key: "q_acted_for_self", label: "J'ai fait quelque chose pour moi" },
  { key: "q_contacted_loved_one", label: "J'ai parlé à quelqu'un qui compte" },
  { key: "q_aligned_with_plan", label: "J'ai avancé sur mon plan" },
];

const PRIORITY_FIELDS = [
  { text: "action_cash", done: "action_cash_done" },
  { text: "project_block", done: "project_block_done" },
  { text: "deliverable", done: "deliverable_done" },
] as const;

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

function greeting(hour: number) {
  if (hour < 5) return "Il est tard";
  if (hour < 12) return "Bonjour";
  if (hour < 18) return "Bon après-midi";
  return "Bonsoir";
}

export function TodayView({ onNavigate, onOpenSos, onExpense, onIncome }: Props) {
  const { data, selectedDate, todayKey, currentLog, updateDailyLog } = useCockpit();
  const now = useNow();
  const isToday = selectedDate === todayKey;
  const hour = now > 0 ? new Date(now).getHours() : 9;

  const activeHabits = useMemo(() => data.settings.habits.filter((h) => !h.archived), [data.settings.habits]);
  const score = computeDailyDisciplineScore(currentLog, activeHabits);
  const streak = useMemo(
    () => computeDisciplineStreak(data.daily_logs, data.settings.habits, todayKey),
    [data.daily_logs, data.settings.habits, todayKey]
  );

  const patch = (p: Partial<DailyLog>) => updateDailyLog(selectedDate, (prev) => ({ ...prev, ...p }));

  const prios = getDefinedPriorities(currentLog);
  const habitsDone = activeHabits.filter((h) => currentLog.habits_completed?.[h.id]).length;
  const morningDone = currentLog.energy !== null && prios.length > 0;
  const dayDone = allPrioritiesDone(currentLog) && habitsDone === activeHabits.length;
  const eveningDone = currentLog.mood !== null && Boolean(currentLog.win.trim());

  // Le moment « naturel » selon l'heure
  const naturalMoment: Moment = !isToday ? "evening" : hour < 12 ? "morning" : hour < 18 ? "day" : "evening";
  const suggested: Moment =
    naturalMoment === "morning" && morningDone
      ? "day"
      : naturalMoment === "day" && !morningDone
        ? "morning"
        : naturalMoment;

  const [openOverride, setOpenOverride] = useState<Record<string, Partial<Record<Moment, boolean>>>>({});
  const isOpen = (m: Moment) => openOverride[selectedDate]?.[m] ?? m === suggested;
  const setOpen = (m: Moment, v: boolean) =>
    setOpenOverride((o) => ({ ...o, [selectedDate]: { ...o[selectedDate], [m]: v } }));

  const pendingUnlocked = data.impulse_decisions.filter(
    (d) => d.status === "pending" && now > 0 && new Date(d.unlock_at).getTime() <= now
  ).length;

  const nextLabel =
    suggested === "morning"
      ? "ton check-in du matin (1 min)"
      : suggested === "day"
        ? dayDone
          ? "rien, ta journée est tenue. Reviens ce soir pour le bilan."
          : "avancer sur ta priorité et tes habitudes"
        : eveningDone
          ? "te reposer, la journée est bouclée."
          : "ton bilan du soir (2 min)";

  const ringTone = scoreTone(score.completedCount === 0 ? null : score.scorePct);

  return (
    <div className="space-y-4">
      {/* ------------------------------------------------------------ HERO */}
      <section className="animate-fade-up overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-surface-2 via-surface to-surface">
        <MissionStrip onOpen={() => onNavigate("plan")} />
        <div className="p-5 sm:p-6">
        <div className="flex items-start gap-5">
          <div className="min-w-0 flex-1 space-y-3">
            <p className="text-sm text-muted">
              {isToday ? `${greeting(hour)}.` : `Tu regardes le ${formatShortDateFr(selectedDate)}.`} Un jour à la fois.
            </p>
            {data.settings.vision ? (
              <p className="flex gap-2 text-base font-medium leading-snug text-ink sm:text-lg">
                <Quote className="mt-1 h-4 w-4 shrink-0 text-good" />
                {data.settings.vision}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate("plan")}
                className="text-left text-sm text-faint underline-offset-4 hover:text-muted hover:underline"
              >
                Écris ton « pourquoi » dans Mon cap : il s&apos;affichera ici chaque jour.
              </button>
            )}
            {data.settings.compass.identity && (
              <p className="text-sm text-muted">
                <span className="text-faint">Je suis quelqu&apos;un </span>
                {data.settings.compass.identity.replace(/^(je suis )?quelqu'un\s*/i, "")}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums",
                  streak.current > 0 ? "bg-warn/12 text-warn" : "bg-white/[0.05] text-muted"
                )}
                title={`Jours d'affilée avec un score d'au moins ${DISCIPLINE_THRESHOLD_PCT} %`}
              >
                <Flame className="h-3.5 w-3.5" />
                {streak.current} jour{streak.current > 1 ? "s" : ""} d&apos;affilée
              </span>
              {pendingUnlocked > 0 && (
                <button type="button" onClick={() => onNavigate("plan", "sas")}>
                  <Badge tone="warn">
                    <ShieldAlert className="h-3 w-3" />
                    {pendingUnlocked} décision(s) prête(s) à trancher
                  </Badge>
                </button>
              )}
            </div>
          </div>
          <Ring value={score.scorePct} size={92} stroke={8} tone={ringTone === "neutral" ? "good" : ringTone}>
            <span className="font-mono text-xl font-semibold tabular-nums">{score.scorePct}%</span>
            <span className="text-[10px] text-muted">
              {score.completedCount}/{score.totalCount}
            </span>
          </Ring>
        </div>

        <div className="mt-5 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">
            <span className="text-muted">Maintenant : </span>
            <span className="font-medium text-ink">{nextLabel}</span>
          </p>
          <button
            type="button"
            onClick={onOpenSos}
            className="self-start text-xs text-muted underline-offset-4 hover:text-ink hover:underline sm:self-auto"
          >
            Coup de mou ? Relis tes repères
          </button>
        </div>
        </div>
      </section>

      {isToday && <QuickActionsBar onExpense={onExpense} onIncome={onIncome} />}

      {/* ---------------------------------------------------------- MATIN */}
      <MomentSection
        id="morning"
        icon={<Sunrise className="h-4 w-4" />}
        title="Matin"
        duration="1 min"
        done={morningDone}
        open={isOpen("morning")}
        onToggle={() => setOpen("morning", !isOpen("morning"))}
        summary={
          morningDone
            ? `Énergie ${currentLog.energy}/10 · ${prios.length} priorité${prios.length > 1 ? "s" : ""}`
            : "Comment tu te sens, et ta priorité du jour"
        }
      >
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">Heures de sommeil</p>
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
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-muted">Mon énergie ce matin</span>
                <span className="font-mono tabular-nums text-good">{currentLog.energy ?? "—"}/10</span>
              </div>
              <ScalePicker value={currentLog.energy} onChange={(v) => patch({ energy: v })} tone="good" />
            </div>
          </div>
          <YesterdayRecap />
          <PrioritiesEditor />
        </div>
      </MomentSection>

      {/* -------------------------------------------------------- JOURNÉE */}
      <MomentSection
        id="day"
        icon={<Sun className="h-4 w-4" />}
        title="Journée"
        duration="au fil de l'eau"
        done={dayDone}
        open={isOpen("day")}
        onToggle={() => setOpen("day", !isOpen("day"))}
        summary={`${prios.filter((p) => p.done).length}/${Math.max(1, prios.length)} priorité · ${habitsDone}/${activeHabits.length} habitudes`}
      >
        <div className="space-y-6">
          <PrioritiesChecklist onEdit={() => setOpen("morning", true)} />
          <HabitsBlock />
          <CommitmentsQuick onOpenCap={() => onNavigate("plan", "engagements")} />
          <FocusBlock />
        </div>
      </MomentSection>

      {/* ----------------------------------------------------------- SOIR */}
      <MomentSection
        id="evening"
        icon={<Moon className="h-4 w-4" />}
        title="Soir"
        duration="2 min"
        done={eveningDone}
        open={isOpen("evening")}
        onToggle={() => setOpen("evening", !isOpen("evening"))}
        summary={
          eveningDone
            ? `Moral ${currentLog.mood}/10 · fier de : ${currentLog.win}`
            : "Fermer la journée et noter ce dont tu es fier"
        }
      >
        <EveningBlock />
      </MomentSection>
    </div>
  );
}

/* ============================================================ Moment UI */

function MomentSection({
  id,
  icon,
  title,
  duration,
  done,
  open,
  onToggle,
  summary,
  children,
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  duration: string;
  done: boolean;
  open: boolean;
  onToggle: () => void;
  summary: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={cx(
        "animate-fade-up scroll-mt-24 overflow-hidden rounded-2xl border bg-surface/90 transition",
        open ? "border-line-strong" : "border-line"
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-5 py-4 text-left transition hover:bg-white/[0.02] sm:px-6"
      >
        <span
          className={cx(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition",
            done ? "bg-good text-canvas" : "bg-white/[0.05] text-muted"
          )}
        >
          {done ? <Check className="h-4 w-4" strokeWidth={3} /> : icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="text-[15px] font-semibold tracking-tight">{title}</span>
            <span className="text-[11px] text-faint">{duration}</span>
          </span>
          <span className="block truncate text-xs text-muted">{summary}</span>
        </span>
        <ChevronDown className={cx("h-4 w-4 shrink-0 text-faint transition", open && "rotate-180")} />
      </button>
      {open && <div className="animate-fade-up border-t border-line px-5 py-5 sm:px-6">{children}</div>}
    </section>
  );
}

/* ============================================================ Mission */

function MissionStrip({ onOpen }: { onOpen: () => void }) {
  const { data, todayKey } = useCockpit();
  const compass = data.settings.compass;
  const m = computeMissionProgress(compass, todayKey);
  if (!m) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-2 border-b border-line px-5 py-2.5 text-left text-xs text-muted transition hover:bg-white/[0.03] hover:text-ink sm:px-6"
      >
        <CompassIcon className="h-3.5 w-3.5 text-good" />
        Fixe ton cap : une mission, une date de fin, des engagements chiffrés.
        <span className="ml-auto text-ink">Commencer →</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      className="block w-full border-b border-line px-5 py-3 text-left transition hover:bg-white/[0.02] sm:px-6"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          {compass.mission_title}
        </span>
        <span className="shrink-0 font-mono text-xs tabular-nums text-muted">
          <span className="font-semibold text-ink">Jour {m.day}</span>/{m.total} · {m.finished ? "terminé" : `J-${m.left}`}
        </span>
      </div>
      <ProgressBar className="mt-2" value={m.pct} height="h-1" />
    </button>
  );
}

function YesterdayRecap() {
  const { data, selectedDate, updateDailyLog } = useCockpit();
  const yKey = addDays(selectedDate, -1);
  const y = data.daily_logs[yKey];
  if (!y) return null;
  const defined = PRIORITY_FIELDS.filter((f) => y[f.text].trim());
  if (defined.length === 0) return null;
  const done = defined.filter((f) => y[f.done]).length;
  const all = done === defined.length;

  return (
    <div className={cx("rounded-xl border px-4 py-3", all ? "border-good/25 bg-good/[0.05]" : "border-line bg-canvas/40")}>
      <p className="text-xs font-medium text-muted">
        {all ? "Hier, tu as tenu toutes tes priorités. Continue." : "Hier, tu avais prévu… L'as-tu fait ?"}
      </p>
      {!all && (
        <div className="mt-2 space-y-1.5">
          {defined.map((f) => (
            <button
              key={f.text}
              type="button"
              onClick={() => updateDailyLog(yKey, (prev) => ({ ...prev, [f.done]: !prev[f.done] }))}
              className="flex w-full items-center gap-2.5 text-left text-sm"
            >
              <span
                className={cx(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                  y[f.done] ? "border-transparent bg-good text-canvas" : "border-line-strong"
                )}
              >
                {y[f.done] && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className={cx(y[f.done] && "text-muted line-through")}>{y[f.text]}</span>
            </button>
          ))}
          <p className="pt-1 text-[11px] text-faint">Pas fait ? Pas de procès. Reprends-le aujourd&apos;hui si ça compte encore.</p>
        </div>
      )}
    </div>
  );
}

/* ============================================================ Priorités */

function PrioritiesEditor() {
  const { selectedDate, currentLog, updateDailyLog } = useCockpit();
  const patch = (p: Partial<DailyLog>) => updateDailyLog(selectedDate, (prev) => ({ ...prev, ...p }));
  const filledExtras = PRIORITY_FIELDS.slice(1).filter((f) => currentLog[f.text].trim()).length;
  const [showExtras, setShowExtras] = useState(false);

  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-ink">Si je ne fais qu&apos;une chose aujourd&apos;hui, c&apos;est…</p>
      <input
        value={currentLog.action_cash}
        onChange={(e) => patch({ action_cash: e.target.value })}
        placeholder="Ex. : envoyer 3 candidatures, aller courir, appeler mon frère…"
        className={cx(inputClass, "h-12 text-[15px]")}
      />
      {showExtras || filledExtras > 0 ? (
        <div className="mt-2 space-y-2">
          {PRIORITY_FIELDS.slice(1).map((f, i) => (
            <input
              key={f.text}
              value={currentLog[f.text]}
              onChange={(e) => patch({ [f.text]: e.target.value } as Partial<DailyLog>)}
              placeholder={i === 0 ? "Deuxième chose (optionnel)" : "Troisième chose (optionnel)"}
              className={inputClass}
            />
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowExtras(true)}
          className="mt-2 inline-flex items-center gap-1.5 text-xs text-faint hover:text-muted"
        >
          <Plus className="h-3.5 w-3.5" /> Ajouter une ou deux autres choses
        </button>
      )}
      <p className="mt-2 text-[11px] text-faint">Une priorité tenue vaut mieux que trois à moitié faites.</p>
    </div>
  );
}

function PrioritiesChecklist({ onEdit }: { onEdit: () => void }) {
  const { selectedDate, currentLog, updateDailyLog } = useCockpit();
  const defined = PRIORITY_FIELDS.filter((f) => currentLog[f.text].trim() || currentLog[f.done]);

  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted">Mes priorités</p>
      {defined.length === 0 ? (
        <button
          type="button"
          onClick={onEdit}
          className="w-full rounded-xl border border-dashed border-line px-4 py-3 text-left text-sm text-muted transition hover:border-line-strong hover:text-ink"
        >
          Tu n&apos;as pas encore choisi ta priorité du jour.{" "}
          <span className="text-ink underline underline-offset-4">La choisir</span>
        </button>
      ) : (
        <div className="space-y-2">
          {defined.map((f, i) => (
            <CheckRow
              key={f.text}
              checked={currentLog[f.done]}
              onToggle={() => updateDailyLog(selectedDate, (prev) => ({ ...prev, [f.done]: !prev[f.done] }))}
              label={currentLog[f.text] || "Priorité"}
              meta={i === 0 ? <Badge tone="good">n°1</Badge> : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================ Habitudes */

function HabitsBlock() {
  const { data, selectedDate, todayKey, currentLog, updateDailyLog, updateSettings } = useCockpit();
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const activeHabits = useMemo(() => data.settings.habits.filter((h) => !h.archived), [data.settings.habits]);
  const streaks = useMemo(
    () => computeHabitStreaks(data.daily_logs, activeHabits, todayKey),
    [data.daily_logs, activeHabits, todayKey]
  );

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const l = label.trim();
    if (!l) return;
    updateSettings((prev) => ({ ...prev, habits: [...prev.habits, { id: `custom_${Date.now()}`, label: l }] }));
    setLabel("");
    setAdding(false);
  };

  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted">Mes habitudes</p>
      <div className="space-y-2">
        {activeHabits.map((h) => {
          const st = streaks[h.id];
          return (
            <CheckRow
              key={h.id}
              checked={Boolean(currentLog.habits_completed?.[h.id])}
              onToggle={() =>
                updateDailyLog(selectedDate, (prev) => ({
                  ...prev,
                  habits_completed: { ...prev.habits_completed, [h.id]: !prev.habits_completed?.[h.id] },
                }))
              }
              label={h.label}
              meta={
                st && st.current > 0 ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-warn" title="Jours d'affilée">
                    <Flame className="h-3 w-3" />
                    {st.current}
                  </span>
                ) : null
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
              placeholder="Ex. : 20 min de marche"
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
            className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2 text-xs text-faint transition hover:bg-white/[0.03] hover:text-muted"
          >
            <Plus className="h-3.5 w-3.5" />
            Nouvelle habitude
          </button>
        )}
      </div>
    </div>
  );
}

/* ================================================================ Focus */

function FocusBlock() {
  const { selectedDate, currentLog } = useCockpit();
  const t = useFocusTimer();
  const [expanded, setExpanded] = useState(false);
  const mm = String(Math.floor(t.secondsLeft / 60)).padStart(2, "0");
  const ss = String(t.secondsLeft % 60).padStart(2, "0");
  const pct = ((t.durationMin * 60 - t.secondsLeft) / (t.durationMin * 60)) * 100;

  if (!expanded && !t.started) {
    return (
      <button
        id="focus"
        type="button"
        onClick={() => setExpanded(true)}
        className="flex w-full items-center gap-3 rounded-xl border border-line bg-canvas/30 px-4 py-3 text-left text-sm text-muted transition hover:border-line-strong hover:text-ink"
      >
        <Timer className="h-4 w-4 shrink-0 text-focus" />
        <span className="flex-1">Besoin de te concentrer ? Lance une session sans distraction.</span>
        {currentLog.project_block_minutes > 0 && <Badge tone="focus">{currentLog.project_block_minutes} min</Badge>}
      </button>
    );
  }

  return (
    <div id="focus" className="rounded-xl border border-focus/25 bg-focus/[0.04] p-4">
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <Ring value={t.started ? pct : 0} size={112} stroke={7} tone="focus">
          <span className="font-mono text-2xl font-semibold tabular-nums">
            {mm}:{ss}
          </span>
          <span className="text-[10px] text-muted">{t.running ? "concentré" : t.started ? "en pause" : "prêt"}</span>
        </Ring>
        <div className="w-full flex-1 space-y-2.5">
          <Segmented
            className="w-full"
            size="sm"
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
          <p className="text-[11px] text-faint">
            {t.started ? (
              <button type="button" onClick={t.finishNow} className="underline-offset-4 hover:text-ink hover:underline">
                Terminer et compter le temps passé
              </button>
            ) : (
              `Téléphone retourné, une seule tâche. ${currentLog.project_block_minutes} min de focus aujourd'hui.`
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ================================================================= Soir */

function EveningBlock() {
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
      /* presse-papiers indisponible */
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-muted">Mon moral ce soir</span>
            <span className="font-mono tabular-nums">{currentLog.mood ?? "—"}/10</span>
          </div>
          <ScalePicker value={currentLog.mood} onChange={(v) => patch({ mood: v })} tone="good" />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-muted">
              Mon stress <span className="font-normal text-faint">· plus bas = mieux</span>
            </span>
            <span className="font-mono tabular-nums">{currentLog.stress ?? "—"}/10</span>
          </div>
          <ScalePicker value={currentLog.stress} onChange={(v) => patch({ stress: v })} tone="warn" />
        </div>
        <div className="space-y-2 pt-1">
          {QUESTIONS.map((q) => (
            <div key={q.key} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/40 px-3.5 py-2.5">
              <span className="text-sm">{q.label}</span>
              <YesNo value={currentLog[q.key]} onChange={(v) => patch({ [q.key]: v })} />
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <p className="mb-1.5 text-xs font-medium text-ink">Aujourd&apos;hui, je suis fier de…</p>
          <input
            value={currentLog.win}
            onChange={(e) => patch({ win: e.target.value })}
            placeholder="Même petit. Surtout petit. (« Je suis sorti marcher »)"
            className={inputClass}
          />
        </div>
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">Merci pour…</p>
          <input
            value={currentLog.gratitude}
            onChange={(e) => patch({ gratitude: e.target.value })}
            placeholder="Une personne, un moment, un truc simple"
            className={inputClass}
          />
        </div>
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">Ce que j&apos;ai dans la tête</p>
          <TextArea
            rows={4}
            value={currentLog.evening_note}
            onChange={(e) => patch({ evening_note: e.target.value })}
            placeholder="Vide ton sac. Personne d'autre ne le lira."
          />
        </div>
        <div className="flex justify-end">
          <Button size="sm" variant="ghost" onClick={() => void copy()}>
            {copied ? <Check className="h-3.5 w-3.5 text-good" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
            {copied ? "Copié" : "Copier ma journée (pour ton journal ou ton psy)"}
          </Button>
        </div>
      </div>
    </div>
  );
}
