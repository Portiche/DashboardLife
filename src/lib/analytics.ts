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

export function computeDailyDisciplineScore(
  log: DailyLog | undefined,
  activeHabits: HabitDefinition[]
): { scorePct: number; level: 0 | 1 | 2 | 3 | 4; completedCount: number; totalCount: number } {
  if (!log) {
    return { scorePct: 0, level: 0, completedCount: 0, totalCount: activeHabits.length + 3 };
  }
  const habitHits = activeHabits.filter((h) => Boolean(log.habits_completed?.[h.id])).length;
  const execHits =
    (log.action_cash_done ? 1 : 0) +
    (log.project_block_done ? 1 : 0) +
    (log.deliverable_done ? 1 : 0);

  const totalCount = Math.max(1, activeHabits.length + 3);
  const completedCount = habitHits + execHits;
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
          totalCount: activeHabits.length + 3,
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
  const yesNo = (v: boolean | null) =>
    v === true ? "Oui" : v === false ? "Non" : "Non renseigné";

  const activeHabits = habits.filter((h) => !h.archived);
  const habitsLines = activeHabits
    .map((h) => `- [${log.habits_completed?.[h.id] ? "x" : " "}] ${h.label}`)
    .join("\n");

  return `# Bilan Cockpit — ${formatFullDateFr(log.date)}
${phaseName ? `> Cap actif : **${phaseName}**\n` : ""}
## Énergie & Corps
- Coucher : ${log.bedtime || "—"} | Sommeil : ${log.sleep_hours ?? "—"} h | Énergie : ${log.energy ?? "—"}/10

## Habitudes du jour
${habitsLines || "- Aucune habitude configurée"}

## Règle 1-1-1 (Exécution)
- [${log.action_cash_done ? "x" : " "}] **Action Cash** : ${log.action_cash || "—"}
- [${log.project_block_done ? "x" : " "}] **Bloc Projet** (${log.project_block_minutes} min) : ${log.project_block || "—"}
- [${log.deliverable_done ? "x" : " "}] **Livrable (Fait > Parfait)** : ${log.deliverable || "—"}

## Radar Mental
- Moral : **${log.mood ?? "—"}/10**
- Clarté mentale : **${log.clarity ?? "—"}/10**
- Stress : **${log.stress ?? "—"}/10**

## Questions d'alignement
1. Agi pour moi aujourd'hui : **${yesNo(log.q_acted_for_self)}**
2. Pris des nouvelles d'un proche / ami : **${yesNo(log.q_contacted_loved_one)}**
3. Resté aligné avec mon plan : **${yesNo(log.q_aligned_with_plan)}**

## Note courte du soir
${log.evening_note?.trim() ? log.evening_note.trim() : "_Aucune note saisie._"}
`;
}
