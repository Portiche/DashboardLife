"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Flame,
  LifeBuoy,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sunrise,
  Timer,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { useFocusTimer } from "@/context/FocusTimerContext";
import {
  allPrioritiesDone,
  computeDailyDisciplineScore,
  computeDisciplineStreak,
  computeHabitStreaks,
  getDefinedPriorities,
} from "@/lib/analytics";
import {
  commitmentCtx,
  computeCommitmentPace,
  computeMissionProgress,
  formatValue,
  PACE_LABEL,
  PACE_TONE,
} from "@/lib/compass";
import type { CockpitTab } from "@/types/cockpit";
import { consumePendingFlow, FLOW_EVENT, type FlowKind } from "@/lib/reminders";
import { EndDayFlow, PRIORITY_FIELDS, StartDayFlow } from "./DayFlows";
import { RemindersNudge } from "./Reminders";
import { quickStepOf, useQuickActions } from "./QuickActions";
import { Badge, Button, cx, IconButton, Modal, ProgressBar, Ring, scoreTone, Segmented } from "./ui";

type Props = {
  onNavigate: (tab: CockpitTab, anchor?: string) => void;
  onOpenSos: () => void;
};

function useNow() {
  const [h, setH] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setH(Date.now());
    queueMicrotask(tick);
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  return h;
}

/** Titre de section façon Notion : MAJUSCULES + point. */
function H({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink">{children}</h2>
      {action}
    </div>
  );
}

export function HubView({ onNavigate, onOpenSos }: Props) {
  const { data, selectedDate, todayKey, currentLog } = useCockpit();
  const now = useNow();
  const hour = now === null ? null : new Date(now).getHours();
  const isToday = selectedDate === todayKey;
  const [flow, setFlow] = useState<"start" | "end" | null>(null);
  const [focusOpen, setFocusOpen] = useState(false);

  // Ouverture depuis un rappel (?do=start | end)
  useEffect(() => {
    const pending = consumePendingFlow();
    if (pending) queueMicrotask(() => setFlow(pending));
    const onFlow = (e: Event) => {
      consumePendingFlow();
      setFlow((e as CustomEvent<FlowKind>).detail);
    };
    window.addEventListener(FLOW_EVENT, onFlow);
    return () => window.removeEventListener(FLOW_EVENT, onFlow);
  }, []);

  const { compass, vision } = data.settings;
  const mission = computeMissionProgress(compass, todayKey);
  const activeHabits = useMemo(() => data.settings.habits.filter((h) => !h.archived), [data.settings.habits]);
  const score = computeDailyDisciplineScore(currentLog, activeHabits);
  const streak = useMemo(
    () => computeDisciplineStreak(data.daily_logs, data.settings.habits, todayKey),
    [data.daily_logs, data.settings.habits, todayKey]
  );

  const prios = getDefinedPriorities(currentLog);
  const started = currentLog.energy !== null || prios.length > 0;
  const ended = currentLog.mood !== null && Boolean(currentLog.win.trim());
  const evening = !isToday || (hour !== null && hour >= 18);
  const pendingUnlocked = data.impulse_decisions.filter(
    (d) => d.status === "pending" && now !== null && new Date(d.unlock_at).getTime() <= now
  ).length;

  return (
    <div className="space-y-8">
      {/* =============================================== COUVERTURE */}
      <section className="animate-fade-up relative overflow-hidden rounded-3xl border border-line">
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_0%_0%,rgb(52_211_153/0.16),transparent_55%),radial-gradient(90%_80%_at_100%_100%,rgb(129_140_248/0.14),transparent_60%)]" />
        <div className="relative flex items-end justify-between gap-4 p-5 sm:p-7">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">
              {mission ? compass.mission_title : "Mon cap"}
            </p>
            {mission ? (
              <>
                <p className="mt-2 font-mono text-5xl font-semibold tabular-nums tracking-tight sm:text-6xl">
                  J{mission.day}
                  <span className="text-2xl text-faint sm:text-3xl">/{mission.total}</span>
                </p>
                <p className="mt-1 text-sm text-muted">
                  {mission.finished ? "Mission terminée." : `${mission.left} jours restants. Un jour à la fois.`}
                </p>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate("plan")}
                className="mt-2 text-left text-xl font-semibold tracking-tight underline-offset-4 hover:underline"
              >
                Fixe ta mission →
              </button>
            )}
          </div>
          <Ring value={score.scorePct} size={84} stroke={7} tone={scoreTone(score.completedCount ? score.scorePct : null) === "neutral" ? "good" : scoreTone(score.scorePct)}>
            <span className="font-mono text-lg font-semibold tabular-nums">{score.scorePct}%</span>
            <span className="text-[9px] uppercase tracking-wider text-faint">aujourd&apos;hui</span>
          </Ring>
        </div>
        {mission && (
          <div className="relative px-5 pb-5 sm:px-7">
            <ProgressBar value={mission.pct} height="h-1.5" />
          </div>
        )}
        <div className="relative flex flex-wrap gap-2 border-t border-line/70 px-5 py-3 sm:px-7">
          <span
            className={cx(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums",
              streak.current > 0 ? "bg-warn/12 text-warn" : "bg-white/[0.05] text-muted"
            )}
          >
            <Flame className="h-3.5 w-3.5" />
            {streak.current} jour{streak.current > 1 ? "s" : ""} d&apos;affilée
          </span>
          {pendingUnlocked > 0 && (
            <button type="button" onClick={() => onNavigate("plan", "sas")}>
              <Badge tone="warn">
                <ShieldAlert className="h-3 w-3" /> {pendingUnlocked} décision(s) à trancher
              </Badge>
            </button>
          )}
        </div>
      </section>

      {/* =============================================== GALERIE */}
      <section className="animate-fade-up grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile
          label="Démarrer ma journée."
          status={started ? "Fait" : "2 min"}
          done={started}
          highlight={!started && !evening}
          icon={<Sunrise className="h-5 w-5" />}
          gradient="from-amber-500/25 via-orange-500/10 to-transparent"
          onClick={() => setFlow("start")}
        />
        <Tile
          label="Focus."
          status={currentLog.project_block_minutes > 0 ? `${currentLog.project_block_minutes} min` : "25 à 90 min"}
          icon={<Timer className="h-5 w-5" />}
          gradient="from-violet-500/25 via-indigo-500/10 to-transparent"
          onClick={() => setFocusOpen(true)}
        />
        <Tile
          label="Finir ma journée."
          status={ended ? "Fait" : "2 min"}
          done={ended}
          highlight={!ended && evening}
          icon={<Moon className="h-5 w-5" />}
          gradient="from-sky-500/25 via-blue-600/10 to-transparent"
          onClick={() => setFlow("end")}
        />
        <Tile
          label="Coup de mou."
          status="Mes repères"
          icon={<LifeBuoy className="h-5 w-5" />}
          gradient="from-rose-500/20 via-pink-500/5 to-transparent"
          onClick={onOpenSos}
        />
      </section>

      <RemindersNudge />

      {/* =============================================== NON NÉGOCIABLES */}
      <section className="animate-fade-up">
        <H
          action={
            prios.length > 0 && (
              <button type="button" onClick={() => setFlow("start")} className="text-xs text-faint hover:text-ink">
                Modifier
              </button>
            )
          }
        >
          {isToday ? "Aujourd'hui, non négociable." : "Ce jour-là, non négociable."}
        </H>
        <Priorities onStart={() => setFlow("start")} />
      </section>

      {/* =============================================== HABITUDES */}
      <section className="animate-fade-up">
        <H>Habitudes.</H>
        <HabitTiles />
      </section>

      {/* =============================================== CAP (Notion) */}
      {(compass.outcomes.length > 0 || compass.identity || vision) && (
        <section className="animate-fade-up grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-line bg-surface/80 p-5">
            <p className="border-b border-line pb-2.5 text-[15px] font-semibold">
              {mission ? `Au jour ${mission.total}, j'ai réussi à` : "Au dernier jour, j'ai réussi à"}
            </p>
            {compass.outcomes.length > 0 ? (
              <ul className="mt-3 space-y-2 text-sm">
                {compass.outcomes.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            ) : (
              <button type="button" onClick={() => onNavigate("plan")} className="mt-3 text-sm text-faint hover:text-ink">
                Écrire mes résultats →
              </button>
            )}
          </div>
          <div className="rounded-2xl border border-line bg-surface/80 p-5">
            <p className="border-b border-line pb-2.5 text-[15px] font-semibold">Je suis quelqu&apos;un…</p>
            <p className="mt-3 text-sm leading-relaxed">
              {compass.identity ? (
                compass.identity.replace(/^(je suis )?quelqu'un\s*/i, "")
              ) : (
                <button type="button" onClick={() => onNavigate("plan")} className="text-faint hover:text-ink">
                  Écrire qui je deviens →
                </button>
              )}
            </p>
          </div>
        </section>
      )}

      {/* =============================================== ENGAGEMENTS (Notion) */}
      <section className="animate-fade-up">
        <H
          action={
            <button type="button" onClick={() => onNavigate("plan", "engagements")} className="text-xs text-faint hover:text-ink">
              Gérer
            </button>
          }
        >
          Mes engagements.
        </H>
        <CommitmentTable onEmpty={() => onNavigate("plan", "engagements")} />
      </section>

      <StartDayFlow open={flow === "start"} onClose={() => setFlow(null)} />
      <EndDayFlow open={flow === "end"} onClose={() => setFlow(null)} />
      <Modal open={focusOpen} onClose={() => setFocusOpen(false)} title="Focus" subtitle="Téléphone retourné, une seule tâche." size="sm">
        <FocusPanel />
      </Modal>
    </div>
  );
}

/* ============================================================ Tuile */

function Tile({
  label,
  status,
  icon,
  gradient,
  onClick,
  done,
  highlight,
}: {
  label: string;
  status: string;
  icon: React.ReactNode;
  gradient: string;
  onClick: () => void;
  done?: boolean;
  highlight?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "group relative flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-2xl border bg-surface p-4 text-left transition active:scale-[0.98]",
        highlight ? "border-ink/40 ring-1 ring-ink/20" : "border-line hover:border-line-strong"
      )}
    >
      <span className={cx("absolute inset-0 bg-gradient-to-br opacity-90 transition group-hover:opacity-100", gradient)} />
      <span className="relative flex items-center justify-between">
        <span className="text-ink/80">{icon}</span>
        <span
          className={cx(
            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
            done ? "bg-good text-canvas" : "bg-black/30 text-ink/80"
          )}
        >
          {done && <Check className="h-3 w-3" strokeWidth={3} />}
          {status}
        </span>
      </span>
      <span className="relative text-[15px] font-bold uppercase leading-tight tracking-[0.06em] sm:text-base">{label}</span>
    </button>
  );
}

/* ====================================================== Priorités */

function Priorities({ onStart }: { onStart: () => void }) {
  const { selectedDate, currentLog, updateDailyLog } = useCockpit();
  const defined = PRIORITY_FIELDS.filter((f) => currentLog[f.text].trim());
  const all = allPrioritiesDone(currentLog);

  if (defined.length === 0) {
    return (
      <button
        type="button"
        onClick={onStart}
        className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-line-strong px-5 py-5 text-left transition hover:bg-white/[0.02]"
      >
        <Plus className="h-5 w-5 text-muted" />
        <span>
          <span className="block text-[15px] font-medium">Choisis ce que tu fais aujourd&apos;hui</span>
          <span className="block text-xs text-muted">1 à 3 tâches. La première est la plus importante.</span>
        </span>
      </button>
    );
  }

  return (
    <div className={cx("overflow-hidden rounded-2xl border", all ? "border-good/30 bg-good/[0.05]" : "border-line bg-surface/80")}>
      {defined.map((f, i) => {
        const done = Boolean(currentLog[f.done]);
        return (
          <button
            key={f.text}
            type="button"
            role="checkbox"
            aria-checked={done}
            onClick={() => updateDailyLog(selectedDate, (p) => ({ ...p, [f.done]: !p[f.done] }))}
            className={cx(
              "flex w-full items-center gap-3.5 px-5 py-4 text-left transition hover:bg-white/[0.02]",
              i > 0 && "border-t border-line"
            )}
          >
            <span
              className={cx(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition",
                done ? "border-transparent bg-good text-canvas" : "border-line-strong"
              )}
            >
              {done && <Check className="h-4 w-4" strokeWidth={3} />}
            </span>
            <span className={cx("flex-1 text-[15px]", done && "text-muted line-through decoration-faint")}>{currentLog[f.text]}</span>
            {i === 0 && <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-good">N°1</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ======================================================= Habitudes */

function HabitTiles() {
  const { data, selectedDate, todayKey, currentLog, updateDailyLog } = useCockpit();
  const habits = useMemo(() => data.settings.habits.filter((h) => !h.archived), [data.settings.habits]);
  const streaks = useMemo(() => computeHabitStreaks(data.daily_logs, habits, todayKey), [data.daily_logs, habits, todayKey]);

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
      {habits.map((h) => {
        const done = Boolean(currentLog.habits_completed?.[h.id]);
        const st = streaks[h.id]?.current ?? 0;
        return (
          <button
            key={h.id}
            type="button"
            role="checkbox"
            aria-checked={done}
            onClick={() =>
              updateDailyLog(selectedDate, (p) => ({
                ...p,
                habits_completed: { ...p.habits_completed, [h.id]: !p.habits_completed?.[h.id] },
              }))
            }
            className={cx(
              "flex min-h-[84px] flex-col justify-between rounded-2xl border p-3.5 text-left transition active:scale-[0.98]",
              done ? "border-transparent bg-good/15" : "border-line bg-surface/80 hover:border-line-strong"
            )}
          >
            <span className="flex items-center justify-between">
              <span
                className={cx(
                  "flex h-6 w-6 items-center justify-center rounded-full border transition",
                  done ? "border-transparent bg-good text-canvas" : "border-line-strong"
                )}
              >
                {done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </span>
              {st > 0 && (
                <span className="inline-flex items-center gap-0.5 font-mono text-[11px] tabular-nums text-warn">
                  <Flame className="h-3 w-3" />
                  {st}
                </span>
              )}
            </span>
            <span className={cx("text-sm font-medium leading-snug", done ? "text-good" : "text-ink")}>{h.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ===================================================== Engagements */

function CommitmentTable({ onEmpty }: { onEmpty: () => void }) {
  const { hydrated } = useCockpit();
  if (!hydrated) return <div className="h-40 rounded-2xl border border-line bg-surface/40" />;
  return <CommitmentRows onEmpty={onEmpty} />;
}

function CommitmentRows({ onEmpty }: { onEmpty: () => void }) {
  const { data, todayKey } = useCockpit();
  const ctx = useMemo(() => commitmentCtx(data), [data]);
  const { bumpCommitment } = useQuickActions();
  const list = data.settings.compass.commitments.filter((c) => !c.archived);

  if (list.length === 0) {
    return (
      <button
        type="button"
        onClick={onEmpty}
        className="w-full rounded-2xl border border-dashed border-line-strong px-5 py-5 text-left text-sm text-muted transition hover:bg-white/[0.02] hover:text-ink"
      >
        + Ajouter un engagement chiffré (épargne, séances, candidatures…)
      </button>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface/80">
      {/* En-têtes (desktop) */}
      <div className="hidden grid-cols-[minmax(0,2fr)_110px_minmax(0,1.4fr)_90px_90px_90px_44px] gap-3 border-b border-line px-5 py-2.5 text-[11px] font-medium text-faint md:grid">
        <span>Engagement</span>
        <span>Statut</span>
        <span>Progression</span>
        <span className="text-right">Actuel</span>
        <span className="text-right">Devrait être</span>
        <span className="text-right">Écart</span>
        <span />
      </div>
      {list.map((c, i) => {
        const pace = computeCommitmentPace(c, todayKey, ctx);
        const tone = PACE_TONE[pace.status];
        const step = quickStepOf(c);
        return (
          <div
            key={c.id}
            className={cx(
              "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-5 py-3.5 md:grid-cols-[minmax(0,2fr)_110px_minmax(0,1.4fr)_90px_90px_90px_44px]",
              i > 0 && "border-t border-line"
            )}
          >
            <span className="truncate text-sm font-medium">{c.label}</span>
            <span className="justify-self-end md:justify-self-start">
              <Badge tone={tone}>{PACE_LABEL[pace.status]}</Badge>
            </span>
            <span className="col-span-2 flex items-center gap-2 md:col-span-1">
              <span className="relative flex-1">
                <ProgressBar value={pace.pct} tone={tone === "neutral" ? "info" : tone} />
                {pace.status !== "done" && pace.expectedPct > 0 && (
                  <span
                    className="absolute -top-0.5 h-2.5 w-0.5 rounded-full bg-ink/70"
                    style={{ left: `calc(${Math.min(100, pace.expectedPct)}% - 1px)` }}
                  />
                )}
              </span>
              <span className="w-9 text-right font-mono text-[11px] tabular-nums text-muted">{Math.round(pace.pct)}%</span>
            </span>
            <span className="font-mono text-xs tabular-nums md:text-right">
              <span className="text-faint md:hidden">Actuel </span>
              {formatValue(pace.current, c.unit)}
              <span className="text-faint"> / {formatValue(c.target_value, c.unit)}</span>
            </span>
            <span className="hidden text-right font-mono text-xs tabular-nums text-muted md:block">{formatValue(pace.expected, c.unit)}</span>
            <span
              className={cx(
                "justify-self-end font-mono text-xs tabular-nums md:justify-self-auto md:text-right",
                pace.gap >= 0 ? "text-good" : "text-warn"
              )}
            >
              {pace.status === "not_started" ? "—" : `${pace.gap >= 0 ? "+" : "−"}${formatValue(Math.abs(pace.gap), c.unit)}`}
            </span>
            <span className="col-span-2 md:col-span-1 md:justify-self-end">
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => bumpCommitment(c.id)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-good/30 bg-good/[0.08] px-2.5 text-xs font-semibold text-good transition hover:bg-good/[0.15] md:w-9 md:justify-center md:px-0"
                  title={`+${step}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="md:hidden">{step} {c.unit}</span>
                </button>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ============================================================ Focus */

function FocusPanel() {
  const { selectedDate, currentLog } = useCockpit();
  const t = useFocusTimer();
  const mm = String(Math.floor(t.secondsLeft / 60)).padStart(2, "0");
  const ss = String(t.secondsLeft % 60).padStart(2, "0");
  const pct = ((t.durationMin * 60 - t.secondsLeft) / (t.durationMin * 60)) * 100;

  return (
    <div className="flex flex-col items-center gap-5">
      <Ring value={t.started ? pct : 0} size={180} stroke={10} tone="focus">
        <span className="font-mono text-4xl font-semibold tabular-nums">
          {mm}:{ss}
        </span>
        <span className="text-xs text-muted">{t.running ? "concentré" : t.started ? "en pause" : "prêt"}</span>
      </Ring>
      <Segmented
        className="w-full"
        size="sm"
        value={String(t.durationMin)}
        onChange={(v) => t.setDuration(Number(v))}
        options={[25, 45, 60, 90].map((m) => ({ value: String(m), label: `${m} min` }))}
      />
      <div className="flex w-full gap-2">
        {t.running ? (
          <Button variant="secondary" className="h-12 flex-1" onClick={t.pause}>
            <Pause className="h-4 w-4" /> Pause
          </Button>
        ) : (
          <Button variant="primary" className="h-12 flex-1" onClick={() => t.start(selectedDate)}>
            <Play className="h-4 w-4" /> {t.started ? "Reprendre" : "Démarrer"}
          </Button>
        )}
        <IconButton label="Réinitialiser" onClick={t.reset} disabled={!t.started} className="h-12 w-12 border border-line">
          <RotateCcw className="h-4 w-4" />
        </IconButton>
      </div>
      <p className="text-xs text-faint">
        {t.started ? (
          <button type="button" onClick={t.finishNow} className="underline-offset-4 hover:text-ink hover:underline">
            Terminer et compter le temps passé
          </button>
        ) : (
          `${currentLog.project_block_minutes} min de focus aujourd'hui.`
        )}
      </p>
    </div>
  );
}
