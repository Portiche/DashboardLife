import type { CockpitData, Commitment, Compass, JourneyKind, StravaActivity, StravaFilter } from "@/types/cockpit";
import { computeFinanceMetrics } from "./analytics";
import { parseDateKey } from "./date";

const DAY = 86_400_000;

function daysBetween(fromKey: string, toKey: string) {
  return Math.round((parseDateKey(toKey).getTime() - parseDateKey(fromKey).getTime()) / DAY);
}

export type MissionProgress = {
  day: number; // 1-based, borné à [0, total]
  total: number;
  left: number;
  pct: number;
  started: boolean;
  finished: boolean;
};

export function computeMissionProgress(compass: Compass, todayKey: string): MissionProgress | null {
  if (!compass.start_date || !compass.end_date) return null;
  const total = Math.max(1, daysBetween(compass.start_date, compass.end_date));
  const elapsed = daysBetween(compass.start_date, todayKey);
  const day = Math.max(0, Math.min(total, elapsed + 1));
  return {
    day,
    total,
    left: Math.max(0, total - elapsed),
    pct: Math.max(0, Math.min(100, (elapsed / total) * 100)),
    started: elapsed >= 0,
    finished: elapsed >= total,
  };
}

export function daysSince(fromKey: string, todayKey: string) {
  return fromKey ? daysBetween(fromKey, todayKey) : 0;
}

export type PaceStatus = "done" | "ahead" | "on_track" | "behind" | "not_started";

export type CommitmentPace = {
  current: number;
  expected: number;
  gap: number; // positif = en avance (dans le sens de l'objectif)
  pct: number; // 0-100 de l'objectif atteint
  expectedPct: number;
  status: PaceStatus;
};

export type ValueCtx = { savings: number; activities: StravaActivity[] };

const STRAVA_TYPES: Record<Exclude<StravaFilter, "all">, string[]> = {
  run: ["Run", "TrailRun", "VirtualRun"],
  ride: ["Ride", "VirtualRide", "EBikeRide", "GravelRide", "MountainBikeRide"],
  walk: ["Walk", "Hike"],
  workout: ["WeightTraining", "Workout", "Crossfit", "HighIntensityIntervalTraining", "Yoga", "Pilates"],
};

export function filterActivities(list: StravaActivity[], filter: StravaFilter = "all", fromKey = "", toKey = "") {
  return list.filter(
    (a) =>
      (filter === "all" || STRAVA_TYPES[filter].includes(a.type)) &&
      (!fromKey || a.date >= fromKey) &&
      (!toKey || a.date <= toKey)
  );
}

export function resolveCommitmentValue(c: Commitment, ctx: number | ValueCtx) {
  const { savings, activities } = typeof ctx === "number" ? { savings: ctx, activities: [] } : ctx;
  if (c.source === "savings") return savings;
  if (c.source === "strava") {
    const acts = filterActivities(activities, c.strava_filter, c.start_date);
    const total =
      c.strava_metric === "km"
        ? acts.reduce((n, a) => n + a.km, 0)
        : c.strava_metric === "hours"
          ? acts.reduce((n, a) => n + a.minutes, 0) / 60
          : acts.length;
    return c.start_value + total;
  }
  return c.current_value;
}

export function commitmentCtx(data: CockpitData): ValueCtx {
  return { savings: currentSavings(data), activities: data.settings.integrations.strava?.activities ?? [] };
}

export function computeCommitmentPace(c: Commitment, todayKey: string, ctx: number | ValueCtx): CommitmentPace {
  const current = resolveCommitmentValue(c, ctx);
  const range = c.target_value - c.start_value;
  const sign = c.direction === "down" ? -1 : 1;
  const span = Math.abs(range) || 1;

  const total = c.start_date && c.deadline ? Math.max(1, daysBetween(c.start_date, c.deadline)) : 0;
  const elapsed = c.start_date ? daysBetween(c.start_date, todayKey) : 0;
  const ratio = total ? Math.max(0, Math.min(1, elapsed / total)) : 0;

  const expected = c.start_value + range * ratio;
  const done = (current - c.target_value) * sign >= 0;
  const pct = Math.max(0, Math.min(100, (((current - c.start_value) * sign) / span) * 100));
  const expectedPct = ratio * 100;
  const gap = (current - expected) * sign;

  let status: PaceStatus;
  if (done) status = "done";
  else if (elapsed < 0) status = "not_started";
  else if (gap >= span * 0.05) status = "ahead";
  else if (gap >= -span * 0.05) status = "on_track";
  else status = "behind";

  return { current, expected, gap, pct, expectedPct, status };
}

export const PACE_LABEL: Record<PaceStatus, string> = {
  done: "Atteint",
  ahead: "En avance",
  on_track: "Dans le rythme",
  behind: "En retard",
  not_started: "Pas commencé",
};

export const PACE_TONE: Record<PaceStatus, "good" | "info" | "warn" | "neutral"> = {
  done: "good",
  ahead: "good",
  on_track: "info",
  behind: "warn",
  not_started: "neutral",
};

export function formatValue(v: number, unit: string) {
  const n = unit === "€" || Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10;
  const s = n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  if (!unit) return s;
  return unit === "€" ? `${s} €` : `${s} ${unit}`;
}

export function currentSavings(data: CockpitData) {
  return computeFinanceMetrics(data.transactions, data.settings.finance_initial_balance).totalSaved;
}

export function savingsAt(data: CockpitData, dateKey: string) {
  let total = data.settings.finance_initial_balance;
  for (const tx of data.transactions) {
    if (tx.date < dateKey) total += tx.type === "income" ? tx.amount : -tx.amount;
  }
  return total;
}

export const JOURNEY_KINDS: Record<JourneyKind, { label: string; tone: "good" | "info" | "warn" | "bad" | "focus" }> = {
  depart: { label: "Point de départ", tone: "focus" },
  epreuve: { label: "Épreuve", tone: "bad" },
  declic: { label: "Déclic", tone: "info" },
  decision: { label: "Décision", tone: "warn" },
  victoire: { label: "Victoire", tone: "good" },
};

/** Ce qui a changé depuis le début de la mission (ou depuis le premier jour suivi). */
export function computeDistance(data: CockpitData, todayKey: string) {
  const logs = Object.values(data.daily_logs).filter((l) => l.date <= todayKey);
  const firstLog = logs.map((l) => l.date).sort()[0] ?? "";
  const from = data.settings.compass.start_date || firstLog;
  const since = logs.filter((l) => !from || l.date >= from);
  const daysTracked = since.filter(
    (l) => l.mood !== null || l.energy !== null || Object.values(l.habits_completed ?? {}).some(Boolean)
  ).length;
  const wins = since.filter((l) => l.win.trim()).length;
  const habitsDone = since.reduce(
    (n, l) => n + Object.values(l.habits_completed ?? {}).filter(Boolean).length,
    0
  );
  const savingsNow = currentSavings(data);
  const savingsThen = from ? savingsAt(data, from) : data.settings.finance_initial_balance;
  const stepsDone = data.settings.phases.reduce((n, p) => n + (p.steps ?? []).filter((s) => s.done).length, 0);
  return { from, days: from ? daysBetween(from, todayKey) : 0, daysTracked, wins, habitsDone, savingsNow, savingsThen, stepsDone };
}
