import type {
  CockpitData,
  DailyLog,
  FinanceTransaction,
  HabitDefinition,
} from "@/types/cockpit";
import {
  addDays,
  formatFullDateFr,
  formatShortDateFr,
  getIsoWeekKey,
  parseDateKey,
  toLocalDateKey,
} from "./date";

export function computeFinanceMetrics(
  transactions: FinanceTransaction[],
  initialBalance: number,
  now: Date = new Date()
) {
  let netMovements = 0;
  let monthIncome = 0;
  let monthExpense = 0;

  const currentYearMonth = toLocalDateKey(now).slice(0, 7); // YYYY-MM

  for (const tx of transactions) {
    const signed = tx.type === "income" ? tx.amount : -tx.amount;
    netMovements += signed;

    if (tx.date.startsWith(currentYearMonth)) {
      if (tx.type === "income") monthIncome += tx.amount;
      else monthExpense += tx.amount;
    }
  }

  const totalSaved = initialBalance + netMovements;
  const monthNet = monthIncome - monthExpense;
  const savingsRate =
    monthIncome > 0 ? Math.round((monthNet / monthIncome) * 100) : null;

  // Weekly evolution series (last 12 weeks)
  const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
  const todayKey = toLocalDateKey(now);

  // Build 12 weekly buckets ending this week
  const weeks: Array<{
    weekKey: string;
    label: string;
    endDate: string;
    income: number;
    expense: number;
    balance: number;
  }> = [];

  for (let w = 11; w >= 0; w--) {
    const refDate = parseDateKey(addDays(todayKey, -w * 7));
    const weekKey = getIsoWeekKey(refDate);
    // Find Sunday of that ISO week
    const day = refDate.getDay() || 7;
    const sunday = new Date(refDate);
    sunday.setDate(refDate.getDate() + (7 - day));
    const endDate = toLocalDateKey(sunday);

    weeks.push({
      weekKey,
      label: weekKey.replace(/^\d{4}-/, ""),
      endDate,
      income: 0,
      expense: 0,
      balance: initialBalance,
    });
  }

  // Group transactions into weeks & compute cumulative balance at each week end
  for (const w of weeks) {
    let cum = initialBalance;
    for (const tx of sorted) {
      if (tx.date <= w.endDate) {
        cum += tx.type === "income" ? tx.amount : -tx.amount;
      }
      const txWeek = getIsoWeekKey(parseDateKey(tx.date));
      if (txWeek === w.weekKey) {
        if (tx.type === "income") w.income += tx.amount;
        else w.expense += tx.amount;
      }
    }
    w.balance = Math.round(cum);
  }

  return {
    totalSaved,
    monthIncome,
    monthExpense,
    monthNet,
    savingsRate,
    weeklySeries: weeks,
  };
}

export function computeHabitStreaks(
  dailyLogs: Record<string, DailyLog>,
  habits: HabitDefinition[],
  todayKey: string = toLocalDateKey()
): Record<string, { current: number; best: number; completed30d: number }> {
  const result: Record<string, { current: number; best: number; completed30d: number }> = {};

  for (const habit of habits) {
    // Current streak: count backwards from today (if today isn't done yet, check from yesterday so evening check-in doesn't look broken at 9am)
    let current = 0;
    const startOffset = dailyLogs[todayKey]?.habits_completed?.[habit.id] ? 0 : -1;
    for (let i = startOffset; i >= -365; i--) {
      const key = addDays(todayKey, i);
      if (dailyLogs[key]?.habits_completed?.[habit.id]) {
        current++;
      } else {
        break;
      }
    }

    // Best streak & 30d count
    let best = 0;
    let running = 0;
    let completed30d = 0;
    for (let i = -364; i <= 0; i++) {
      const key = addDays(todayKey, i);
      const done = Boolean(dailyLogs[key]?.habits_completed?.[habit.id]);
      if (done) {
        running++;
        if (running > best) best = running;
        if (i >= -29) completed30d++;
      } else {
        running = 0;
      }
    }

    result[habit.id] = { current, best, completed30d };
  }

  return result;
}

/** Priorités du jour réellement définies (texte saisi ou cochée). */
export function getDefinedPriorities(log: DailyLog) {
  return [
    { text: log.action_cash, done: log.action_cash_done },
    { text: log.project_block, done: log.project_block_done },
    { text: log.deliverable, done: log.deliverable_done },
  ].filter((p) => p.text.trim() || p.done);
}

/** Toutes les priorités définies sont faites (et au moins une). */
export function allPrioritiesDone(log: DailyLog): boolean {
  const defined = getDefinedPriorities(log);
  return defined.length > 0 && defined.every((p) => p.done);
}

/**
 * Score du jour = habitudes cochées + priorités tenues + bilan du soir fait.
 * Seules les priorités écrites comptent : une seule priorité tenue = 100 % de ce bloc.
 */
export function computeDailyDisciplineScore(
  log: DailyLog | undefined,
  activeHabits: HabitDefinition[]
): { scorePct: number; level: 0 | 1 | 2 | 3 | 4; completedCount: number; totalCount: number } {
  if (!log) {
    return { scorePct: 0, level: 0, completedCount: 0, totalCount: activeHabits.length + 2 };
  }
  const habitHits = activeHabits.filter((h) => Boolean(log.habits_completed?.[h.id])).length;
  const prios = getDefinedPriorities(log);
  const prioTotal = Math.max(1, prios.length);
  const prioDone = prios.filter((p) => p.done).length;
  const reviewDone = log.mood !== null ? 1 : 0;

  const totalCount = activeHabits.length + prioTotal + 1;
  const completedCount = habitHits + prioDone + reviewDone;
  const scorePct = Math.round((completedCount / totalCount) * 100);

  let level: 0 | 1 | 2 | 3 | 4 = 0;
  if (completedCount === 0) level = 0;
  else if (scorePct < 35) level = 1;
  else if (scorePct < 65) level = 2;
  else if (scorePct < 90) level = 3;
  else level = 4;

  return { scorePct, level, completedCount, totalCount };
}

export type HeatmapDay = {
  date: string;
  scorePct: number;
  level: 0 | 1 | 2 | 3 | 4;
  completedCount: number;
  totalCount: number;
};

export function buildAnnualHeatmap(
  dailyLogs: Record<string, DailyLog>,
  habits: HabitDefinition[],
  todayKey: string = toLocalDateKey(),
  numWeeks: number = 52
): HeatmapDay[][] {
  const activeHabits = habits.filter((h) => !h.archived);
  const todayDate = parseDateKey(todayKey);
  const jsDay = todayDate.getDay(); // 0=Sun..6=Sat
  const isoDayOffset = jsDay === 0 ? 6 : jsDay - 1; // Mon=0..Sun=6
  const endOfGridSunday = addDays(todayKey, 6 - isoDayOffset);
  const totalDays = numWeeks * 7;
  const startMonday = addDays(endOfGridSunday, -(totalDays - 1));

  const columns: HeatmapDay[][] = [];
  for (let w = 0; w < numWeeks; w++) {
    const col: HeatmapDay[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(startMonday, w * 7 + d);
      if (date > todayKey) {
        col.push({
          date,
          scorePct: 0,
          level: 0,
          completedCount: 0,
          totalCount: activeHabits.length + 2,
        });
      } else {
        const res = computeDailyDisciplineScore(dailyLogs[date], activeHabits);
        col.push({ date, ...res });
      }
    }
    columns.push(col);
  }
  return columns;
}

export function buildSleepMoodSeries(
  dailyLogs: Record<string, DailyLog>,
  todayKey: string = toLocalDateKey(),
  days: number = 21
) {
  const series: Array<{
    date: string;
    label: string;
    sleep: number | null;
    mood: number | null;
    energy: number | null;
  }> = [];

  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(todayKey, -i);
    const log = dailyLogs[date];
    series.push({
      date,
      label: formatShortDateFr(date),
      sleep: log?.sleep_hours ?? null,
      mood: log?.mood ?? null,
      energy: log?.energy ?? null,
    });
  }
  return series;
}

export function computeWeeklySummary(
  data: CockpitData,
  todayKey: string = toLocalDateKey()
) {
  const startDate = addDays(todayKey, -6); // last 7 days inclusive
  const activeHabits = data.settings.habits.filter((h) => !h.archived);

  let income7d = 0;
  let expense7d = 0;
  for (const tx of data.transactions) {
    if (tx.date >= startDate && tx.date <= todayKey) {
      if (tx.type === "income") income7d += tx.amount;
      else expense7d += tx.amount;
    }
  }
  const savingsDelta7d = income7d - expense7d;

  let moodSum = 0;
  let moodCount = 0;
  let sleepSum = 0;
  let sleepCount = 0;
  let energySum = 0;
  let energyCount = 0;
  let stressSum = 0;
  let stressCount = 0;
  let habitChecks = 0;
  const habitPossible = 7 * Math.max(1, activeHabits.length);
  let rule111CompletedDays = 0;
  let execTasksCompleted = 0;

  const perHabitCount: Record<string, number> = {};
  for (const h of activeHabits) perHabitCount[h.id] = 0;

  for (let i = 6; i >= 0; i--) {
    const date = addDays(todayKey, -i);
    const log = data.daily_logs[date];
    if (!log) continue;

    if (typeof log.mood === "number") {
      moodSum += log.mood;
      moodCount++;
    }
    if (typeof log.sleep_hours === "number") {
      sleepSum += log.sleep_hours;
      sleepCount++;
    }
    if (typeof log.energy === "number") {
      energySum += log.energy;
      energyCount++;
    }
    if (typeof log.stress === "number") {
      stressSum += log.stress;
      stressCount++;
    }

    for (const h of activeHabits) {
      if (log.habits_completed?.[h.id]) {
        habitChecks++;
        perHabitCount[h.id] = (perHabitCount[h.id] ?? 0) + 1;
      }
    }

    const dayExec =
      (log.action_cash_done ? 1 : 0) +
      (log.project_block_done ? 1 : 0) +
      (log.deliverable_done ? 1 : 0);
    execTasksCompleted += dayExec;
    if (dayExec === 3) rule111CompletedDays++;
  }

  return {
    startDate,
    endDate: todayKey,
    income7d,
    expense7d,
    savingsDelta7d,
    avgMood: moodCount > 0 ? Number((moodSum / moodCount).toFixed(1)) : null,
    avgSleep: sleepCount > 0 ? Number((sleepSum / sleepCount).toFixed(1)) : null,
    avgEnergy: energyCount > 0 ? Number((energySum / energyCount).toFixed(1)) : null,
    avgStress: stressCount > 0 ? Number((stressSum / stressCount).toFixed(1)) : null,
    habitSuccessRate:
      activeHabits.length > 0 ? Math.round((habitChecks / habitPossible) * 100) : 0,
    habitBreakdown: activeHabits.map((h) => ({
      id: h.id,
      label: h.label,
      daysDone: perHabitCount[h.id] ?? 0,
      rate: Math.round(((perHabitCount[h.id] ?? 0) / 7) * 100),
    })),
    rule111CompletedDays,
    execTasksCompleted,
  };
}

export function formatJournalMarkdownExport(
  log: DailyLog,
  habits: HabitDefinition[],
  phaseName?: string
): string {
  const yesNo = (v: boolean | null) => (v === true ? "Oui" : v === false ? "Non" : "—");
  const activeHabits = habits.filter((h) => !h.archived);
  const habitsLines = activeHabits
    .map((h) => `- [${log.habits_completed?.[h.id] ? "x" : " "}] ${h.label}`)
    .join("\n");
  const prios = getDefinedPriorities(log)
    .map((p) => `- [${p.done ? "x" : " "}] ${p.text || "—"}`)
    .join("\n");

  return `# Ma journée — ${formatFullDateFr(log.date)}
${phaseName ? `> Étape en cours : **${phaseName}**\n` : ""}
## Matin
- Sommeil : ${log.sleep_hours ?? "—"} h · Énergie : ${log.energy ?? "—"}/10

## Mes priorités
${prios || "- Aucune priorité définie"}

## Habitudes
${habitsLines || "- Aucune habitude"}

## Soir
- Moral : ${log.mood ?? "—"}/10 · Stress : ${log.stress ?? "—"}/10
- J'ai fait quelque chose pour moi : ${yesNo(log.q_acted_for_self)}
- J'ai parlé à quelqu'un qui compte : ${yesNo(log.q_contacted_loved_one)}
- J'ai avancé sur mon plan : ${yesNo(log.q_aligned_with_plan)}

**Fier de :** ${log.win || "—"}
**Merci pour :** ${log.gratitude || "—"}

${log.evening_note?.trim() || ""}
`;
}

/* ===========================================================================
 * v2 — Discipline, tendances, insights, projections
 * ========================================================================= */

export const DISCIPLINE_THRESHOLD_PCT = 70;

/** Lundi (YYYY-MM-DD) de la semaine contenant dateKey. */
export function getMondayOf(dateKey: string): string {
  const jsDay = parseDateKey(dateKey).getDay();
  const offset = jsDay === 0 ? 6 : jsDay - 1;
  return addDays(dateKey, -offset);
}

/**
 * Série de jours « tenus » (score ≥ seuil). Si aujourd'hui n'est pas encore
 * validé, la série part d'hier : elle n'apparaît pas cassée en pleine journée.
 */
export function computeDisciplineStreak(
  dailyLogs: Record<string, DailyLog>,
  habits: HabitDefinition[],
  todayKey: string,
  thresholdPct: number = DISCIPLINE_THRESHOLD_PCT
): { current: number; best: number; todayValidated: boolean } {
  const active = habits.filter((h) => !h.archived);
  const ok = (key: string) =>
    computeDailyDisciplineScore(dailyLogs[key], active).scorePct >= thresholdPct;

  const todayValidated = ok(todayKey);
  let current = 0;
  for (let i = todayValidated ? 0 : -1; i >= -730; i--) {
    if (ok(addDays(todayKey, i))) current++;
    else break;
  }

  let best = 0;
  let run = 0;
  for (let i = -364; i <= 0; i++) {
    if (ok(addDays(todayKey, i))) {
      run++;
      best = Math.max(best, run);
    } else run = 0;
  }
  return { current, best: Math.max(best, current), todayValidated };
}

export function buildDailySeries(
  dailyLogs: Record<string, DailyLog>,
  habits: HabitDefinition[],
  todayKey: string,
  days: number
) {
  const active = habits.filter((h) => !h.archived);
  const out: Array<{
    date: string;
    label: string;
    score: number | null;
    sleep: number | null;
    energy: number | null;
    mood: number | null;
    stress: number | null;
    focus: number;
  }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(todayKey, -i);
    const log = dailyLogs[date];
    out.push({
      date,
      label: formatShortDateFr(date),
      score: log ? computeDailyDisciplineScore(log, active).scorePct : null,
      sleep: log?.sleep_hours ?? null,
      energy: log?.energy ?? null,
      mood: log?.mood ?? null,
      stress: log?.stress ?? null,
      focus: log?.project_block_minutes ?? 0,
    });
  }
  return out;
}

export type PeriodStats = {
  daysLogged: number;
  avgScore: number | null;
  avgSleep: number | null;
  avgEnergy: number | null;
  avgMood: number | null;
  avgStress: number | null;
  focusMinutes: number;
  fullExecDays: number;
  habitRate: number | null;
  income: number;
  expense: number;
};

/** Statistiques sur `days` jours se terminant à `endKey` (inclus). */
export function computePeriodStats(
  data: CockpitData,
  endKey: string,
  days: number
): PeriodStats {
  const active = data.settings.habits.filter((h) => !h.archived);
  const startKey = addDays(endKey, -(days - 1));
  const acc = { score: [] as number[], sleep: [] as number[], energy: [] as number[], mood: [] as number[], stress: [] as number[] };
  let focusMinutes = 0;
  let fullExecDays = 0;
  let habitHits = 0;
  let habitSlots = 0;
  let daysLogged = 0;

  for (let i = 0; i < days; i++) {
    const date = addDays(startKey, i);
    const log = data.daily_logs[date];
    if (!log) continue;
    daysLogged++;
    acc.score.push(computeDailyDisciplineScore(log, active).scorePct);
    if (typeof log.sleep_hours === "number") acc.sleep.push(log.sleep_hours);
    if (typeof log.energy === "number") acc.energy.push(log.energy);
    if (typeof log.mood === "number") acc.mood.push(log.mood);
    if (typeof log.stress === "number") acc.stress.push(log.stress);
    focusMinutes += log.project_block_minutes || 0;
    if (allPrioritiesDone(log)) fullExecDays++;
    for (const h of active) {
      habitSlots++;
      if (log.habits_completed?.[h.id]) habitHits++;
    }
  }

  const avg = (arr: number[]) =>
    arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : null;

  let income = 0;
  let expense = 0;
  for (const tx of data.transactions) {
    if (tx.date >= startKey && tx.date <= endKey) {
      if (tx.type === "income") income += tx.amount;
      else expense += tx.amount;
    }
  }

  return {
    daysLogged,
    avgScore: avg(acc.score) !== null ? Math.round(avg(acc.score)!) : null,
    avgSleep: avg(acc.sleep),
    avgEnergy: avg(acc.energy),
    avgMood: avg(acc.mood),
    avgStress: avg(acc.stress),
    focusMinutes,
    fullExecDays,
    habitRate: habitSlots > 0 ? Math.round((habitHits / habitSlots) * 100) : null,
    income,
    expense,
  };
}

export type Insight = { tone: "positive" | "warning" | "neutral"; text: string };

/** Corrélations simples tirées des 60 derniers jours. */
export function computeInsights(data: CockpitData, todayKey: string): Insight[] {
  const insights: Insight[] = [];
  const active = data.settings.habits.filter((h) => !h.archived);
  const logs: DailyLog[] = [];
  for (let i = 59; i >= 0; i--) {
    const log = data.daily_logs[addDays(todayKey, -i)];
    if (log) logs.push(log);
  }
  if (logs.length < 7) return insights;

  const mean = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : NaN);

  // Sommeil → énergie
  const goodSleep = logs.filter((l) => (l.sleep_hours ?? 0) >= 7 && l.energy !== null);
  const badSleep = logs.filter((l) => l.sleep_hours !== null && l.sleep_hours < 7 && l.energy !== null);
  if (goodSleep.length >= 3 && badSleep.length >= 3) {
    const diff = mean(goodSleep.map((l) => l.energy!)) - mean(badSleep.map((l) => l.energy!));
    if (Math.abs(diff) >= 0.4) {
      insights.push({
        tone: diff > 0 ? "positive" : "neutral",
        text: `Avec 7 h de sommeil ou plus, ton énergie est ${diff > 0 ? "plus haute" : "plus basse"} de ${Math.abs(diff).toFixed(1)} pt en moyenne.`,
      });
    }
  }

  // Habitude la plus liée au moral
  let bestHabit: { label: string; diff: number } | null = null;
  for (const h of active) {
    const withH = logs.filter((l) => l.habits_completed?.[h.id] && l.mood !== null);
    const without = logs.filter((l) => !l.habits_completed?.[h.id] && l.mood !== null);
    if (withH.length < 3 || without.length < 3) continue;
    const diff = mean(withH.map((l) => l.mood!)) - mean(without.map((l) => l.mood!));
    if (!bestHabit || diff > bestHabit.diff) bestHabit = { label: h.label, diff };
  }
  if (bestHabit && bestHabit.diff >= 0.4) {
    insights.push({
      tone: "positive",
      text: `Les jours « ${bestHabit.label} », ton moral gagne +${bestHabit.diff.toFixed(1)} pt.`,
    });
  }

  // Meilleur / pire jour de la semaine (score)
  const names = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  const byDay: number[][] = [[], [], [], [], [], [], []];
  for (const l of logs) {
    byDay[parseDateKey(l.date).getDay()].push(computeDailyDisciplineScore(l, active).scorePct);
  }
  const dayAvgs = byDay
    .map((arr, idx) => ({ idx, avg: arr.length >= 2 ? mean(arr) : NaN }))
    .filter((d) => !Number.isNaN(d.avg));
  if (dayAvgs.length >= 5) {
    const sorted = [...dayAvgs].sort((a, b) => a.avg - b.avg);
    const worst = sorted[0];
    const best = sorted[sorted.length - 1];
    if (best.avg - worst.avg >= 10) {
      insights.push({
        tone: "warning",
        text: `Ton point faible : le ${names[worst.idx]} (${Math.round(worst.avg)} % en moyenne) contre ${Math.round(best.avg)} % le ${names[best.idx]}. Prépare-le la veille.`,
      });
    }
  }

  // Habitude la plus fragile sur 14 jours
  const recent = computePeriodStats(data, todayKey, 14);
  if (recent.daysLogged >= 5) {
    let weakest: { label: string; rate: number } | null = null;
    for (const h of active) {
      let hits = 0;
      let n = 0;
      for (let i = 0; i < 14; i++) {
        const l = data.daily_logs[addDays(todayKey, -i)];
        if (!l) continue;
        n++;
        if (l.habits_completed?.[h.id]) hits++;
      }
      if (n === 0) continue;
      const rate = Math.round((hits / n) * 100);
      if (!weakest || rate < weakest.rate) weakest = { label: h.label, rate };
    }
    if (weakest && weakest.rate < 60) {
      insights.push({
        tone: "warning",
        text: `« ${weakest.label} » ne tient qu'à ${weakest.rate} % sur 14 jours. Rends-la plus petite ou plus facile à démarrer.`,
      });
    }
  }

  return insights;
}

export function computeExpenseBreakdown(transactions: FinanceTransaction[], fromKey: string, toKey: string) {
  const byCat: Record<string, number> = {};
  let total = 0;
  for (const tx of transactions) {
    if (tx.type !== "expense" || tx.date < fromKey || tx.date > toKey) continue;
    byCat[tx.category] = (byCat[tx.category] ?? 0) + tx.amount;
    total += tx.amount;
  }
  return {
    total,
    items: Object.entries(byCat)
      .map(([category, amount]) => ({ category, amount, pct: total > 0 ? (amount / total) * 100 : 0 }))
      .sort((a, b) => b.amount - a.amount),
  };
}

/** Épargne nette moyenne / mois sur 90 jours et date estimée d'atteinte d'une cible. */
export function computeSavingsProjection(
  transactions: FinanceTransaction[],
  currentBalance: number,
  target: number | null,
  todayKey: string
) {
  const from = addDays(todayKey, -89);
  let net = 0;
  for (const tx of transactions) {
    if (tx.date >= from && tx.date <= todayKey) net += tx.type === "income" ? tx.amount : -tx.amount;
  }
  const monthlyNet = Math.round((net / 90) * 30);
  let etaDate: string | null = null;
  let monthsLeft: number | null = null;
  if (target !== null && target > currentBalance && monthlyNet > 0) {
    monthsLeft = (target - currentBalance) / monthlyNet;
    etaDate = addDays(todayKey, Math.ceil(monthsLeft * 30));
  }
  return { monthlyNet, etaDate, monthsLeft };
}
