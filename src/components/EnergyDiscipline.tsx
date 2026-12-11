"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  Check,
  Flame,
  Moon,
  Plus,
  Trash2,
  Zap,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import {
  buildAnnualHeatmap,
  buildSleepMoodSeries,
  computeHabitStreaks,
  type HeatmapDay,
} from "@/lib/analytics";
import { formatFullDateFr } from "@/lib/date";

const HEATMAP_COLORS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-[#161D2B]",
  1: "bg-emerald-950 border border-emerald-800/40",
  2: "bg-emerald-800/80",
  3: "bg-emerald-600",
  4: "bg-emerald-400",
};

export function EnergyDiscipline() {
  const {
    data,
    selectedDate,
    todayKey,
    currentLog,
    updateDailyLog,
    updateSettings,
  } = useCockpit();

  const [newHabitName, setNewHabitName] = useState("");
  const [hoveredDay, setHoveredDay] = useState<HeatmapDay | null>(null);

  const activeHabits = useMemo(
    () => data.settings.habits.filter((h) => !h.archived),
    [data.settings.habits]
  );

  const streaks = useMemo(
    () => computeHabitStreaks(data.daily_logs, activeHabits, todayKey),
    [data.daily_logs, activeHabits, todayKey]
  );

  const sleepMoodSeries = useMemo(
    () => buildSleepMoodSeries(data.daily_logs, todayKey, 21),
    [data.daily_logs, todayKey]
  );

  const heatmapCols = useMemo(
    () => buildAnnualHeatmap(data.daily_logs, data.settings.habits, todayKey, 52),
    [data.daily_logs, data.settings.habits, todayKey]
  );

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
    const id = `custom_${Date.now()}`;
    updateSettings((prev) => ({
      ...prev,
      habits: [...prev.habits, { id, label }],
    }));
    setNewHabitName("");
  };

  const handleRemoveHabit = (id: string) => {
    updateSettings((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== id),
    }));
  };

  const adjustSleepHours = (delta: number) => {
    const current = currentLog.sleep_hours ?? 7.0;
    const next = Math.min(14, Math.max(0, Math.round((current + delta) * 2) / 2));
    updateDailyLog(selectedDate, (prev) => ({ ...prev, sleep_hours: next }));
  };

  return (
    <section className="rounded-2xl border border-[#1E2638] bg-[#121722] p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <Activity className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Énergie, Corps & Discipline
            </h2>
            <p className="text-xs text-[#8B9BB4]">
              Sommeil, habitudes à streaks & régularité annuelle
            </p>
          </div>
        </div>
      </div>

      {/* Sleep & Energy Check-in */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* Bedtime */}
        <div className="rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3.5">
          <label className="flex items-center gap-1.5 text-xs font-medium text-[#8B9BB4]">
            <Moon className="h-3.5 w-3.5 text-sky-400" />
            Heure de coucher
          </label>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="time"
              value={currentLog.bedtime || "23:15"}
              onChange={(e) =>
                updateDailyLog(selectedDate, (prev) => ({
                  ...prev,
                  bedtime: e.target.value,
                }))
              }
              className="w-full rounded-lg border border-[#1E2638] bg-[#121722] px-3 py-2 font-mono text-sm text-slate-100 outline-none focus:border-sky-500/60"
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["22:30", "23:00", "23:30", "00:00"].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() =>
                  updateDailyLog(selectedDate, (prev) => ({
                    ...prev,
                    bedtime: preset,
                  }))
                }
                className={`rounded-md px-2 py-0.5 font-mono text-[11px] transition ${
                  currentLog.bedtime === preset
                    ? "bg-sky-500/20 text-sky-300"
                    : "bg-[#121722] text-[#8B9BB4] hover:text-slate-200"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Sleep Duration */}
        <div className="rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3.5">
          <label className="flex items-center justify-between text-xs font-medium text-[#8B9BB4]">
            <span>Heures dormies</span>
            <span className="font-mono text-sm font-bold text-sky-400">
              {currentLog.sleep_hours !== null ? `${currentLog.sleep_hours} h` : "—"}
            </span>
          </label>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => adjustSleepHours(-0.5)}
              className="flex h-9 w-10 items-center justify-center rounded-lg border border-[#1E2638] bg-[#121722] font-mono text-sm font-semibold text-slate-200 hover:border-sky-500/40"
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
              className="w-full rounded-lg border border-[#1E2638] bg-[#121722] px-3 py-2 text-center font-mono text-sm text-slate-100 outline-none focus:border-sky-500/60"
            />
            <button
              type="button"
              onClick={() => adjustSleepHours(0.5)}
              className="flex h-9 w-10 items-center justify-center rounded-lg border border-[#1E2638] bg-[#121722] font-mono text-sm font-semibold text-slate-200 hover:border-sky-500/40"
            >
              +0.5
            </button>
          </div>
        </div>

        {/* Energy 1-10 */}
        <div className="rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#8B9BB4]">
            <span className="inline-flex items-center gap-1">
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              Niveau d&apos;énergie
            </span>
            <span className="font-mono text-sm font-bold text-emerald-400">
              {currentLog.energy !== null ? `${currentLog.energy}/10` : "—"}
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => {
              const active = currentLog.energy === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() =>
                    updateDailyLog(selectedDate, (prev) => ({ ...prev, energy: val }))
                  }
                  className={`h-8 rounded-lg font-mono text-xs font-semibold transition ${
                    active
                      ? "bg-emerald-500 text-[#0B0E14]"
                      : "border border-[#1E2638] bg-[#121722] text-[#8B9BB4] hover:border-emerald-500/40 hover:text-slate-100"
                  }`}
                >
                  {val}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Habits + Sleep vs Mood Chart */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Daily Habits (Streaks) */}
        <div className="rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3.5 lg:col-span-5">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#8B9BB4]">
              Habitudes quotidiennes
            </span>
            <span className="font-mono text-xs text-emerald-400">
              {activeHabits.filter((h) => currentLog.habits_completed?.[h.id]).length}/
              {activeHabits.length}
            </span>
          </div>

          <div className="space-y-2">
            {activeHabits.map((habit) => {
              const checked = Boolean(currentLog.habits_completed?.[habit.id]);
              const st = streaks[habit.id] ?? { current: 0, best: 0, completed30d: 0 };
              const isCore = ["sport", "no_alcohol", "hydration_food"].includes(habit.id);

              return (
                <div
                  key={habit.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                    checked
                      ? "border-emerald-500/40 bg-emerald-500/10"
                      : "border-[#1E2638] bg-[#121722] hover:border-slate-700"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleHabit(habit.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                        checked
                          ? "border-emerald-400 bg-emerald-400 text-[#0B0E14]"
                          : "border-[#2D384F] bg-[#0B0E14] text-transparent"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                    <span
                      className={`truncate text-sm font-medium ${
                        checked ? "text-emerald-100" : "text-slate-200"
                      }`}
                    >
                      {habit.label}
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      title={`Record : ${st.best} j · 30j : ${st.completed30d}/30`}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-xs font-semibold ${
                        st.current > 0
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-[#1E2638] text-[#8B9BB4]"
                      }`}
                    >
                      <Flame className="h-3 w-3" />
                      {st.current}j
                    </span>
                    {!isCore && (
                      <button
                        type="button"
                        onClick={() => handleRemoveHabit(habit.id)}
                        className="rounded p-1 text-[#8B9BB4] hover:text-rose-400"
                        title="Supprimer cette habitude"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleAddHabit} className="mt-2.5 flex gap-1.5">
            <input
              type="text"
              value={newHabitName}
              onChange={(e) => setNewHabitName(e.target.value)}
              placeholder="+ Nouvelle habitude (ex: Lecture 15 min)..."
              className="min-w-0 flex-1 rounded-lg border border-[#1E2638] bg-[#121722] px-2.5 py-1.5 text-xs text-slate-200 placeholder-[#8B9BB4]/60 outline-none focus:border-emerald-500/60"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-lg border border-[#1E2638] bg-[#121722] px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:border-emerald-500/40"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>

        {/* Sleep vs Mood Cross Chart */}
        <div className="rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3.5 lg:col-span-7">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-200">
              Graphique croisé : Moral (1–10) vs Sommeil (heures) · 21 jours
            </span>
            <div className="flex items-center gap-3 text-[11px] text-[#8B9BB4]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-sky-500/60" /> Sommeil (h)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Moral (/10)
              </span>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={sleepMoodSeries}
                margin={{ top: 8, right: 0, left: -18, bottom: 0 }}
              >
                <CartesianGrid stroke="#1E2638" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#8B9BB4"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  interval={2}
                />
                <YAxis
                  yAxisId="left"
                  domain={[0, 10]}
                  stroke="#38BDF8"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 10]}
                  stroke="#10B981"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#121722",
                    borderColor: "#1E2638",
                    borderRadius: "10px",
                    fontSize: "12px",
                    color: "#E6EDF7",
                  }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="sleep"
                  name="Sommeil (h)"
                  fill="#0284C7"
                  fillOpacity={0.45}
                  radius={[4, 4, 0, 0]}
                  barSize={12}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="mood"
                  name="Moral (/10)"
                  stroke="#34D399"
                  strokeWidth={2.5}
                  dot={{ r: 2.5, fill: "#34D399" }}
                  connectNulls
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Annual Discipline Heatmap */}
      <div className="mt-4 rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-slate-200">
              Heatmap annuelle de discipline (52 semaines · Habitudes + Règle 1-1-1)
            </p>
            <p className="text-[11px] text-[#8B9BB4]">
              {hoveredDay
                ? `${formatFullDateFr(hoveredDay.date)} — ${hoveredDay.completedCount}/${hoveredDay.totalCount} (${hoveredDay.scorePct} %)`
                : "Survolez ou touchez une case pour voir le détail du jour"}
            </p>
          </div>
          <div className="flex items-center gap-1 text-[10px] text-[#8B9BB4]">
            <span>Moins</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className={`inline-block h-2.5 w-2.5 rounded-[2px] ${HEATMAP_COLORS[lvl]}`}
              />
            ))}
            <span>Plus</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-flex gap-[3px]">
            {heatmapCols.map((col, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-[3px]">
                {col.map((cell) => (
                  <button
                    key={cell.date}
                    type="button"
                    onMouseEnter={() => setHoveredDay(cell)}
                    onClick={() => setHoveredDay(cell)}
                    aria-label={`${cell.date}: ${cell.scorePct}%`}
                    className={`h-3 w-3 rounded-[2px] transition-transform hover:scale-125 ${
                      cell.date > todayKey ? "opacity-20" : ""
                    } ${HEATMAP_COLORS[cell.level]}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
