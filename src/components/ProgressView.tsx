"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  BarChart3,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Flame,
  Lightbulb,
  Trophy,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import {
  buildAnnualHeatmap,
  buildDailySeries,
  computeHabitStreaks,
  computeInsights,
  computePeriodStats,
  DISCIPLINE_THRESHOLD_PCT,
  getMondayOf,
  type HeatmapDay,
} from "@/lib/analytics";
import { addDays, formatCurrencyEUR, formatFullDateFr, formatShortDateFr, getIsoWeekKey, parseDateKey } from "@/lib/date";
import { countReached } from "@/lib/prospects";
import {
  Badge,
  Card,
  cx,
  Delta,
  EmptyState,
  Field,
  IconButton,
  inputClass,
  ProgressBar,
  ScalePicker,
  Segmented,
  Stat,
  TextArea,
} from "./ui";

const tooltipStyle = {
  contentStyle: {
    background: "#161b24",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 12,
    fontSize: 12,
  },
  labelStyle: { color: "#8c95a6" },
};

export function ProgressView({ onOpenDay }: { onOpenDay: (date: string) => void }) {
  const { data, todayKey, hydrated } = useCockpit();
  const [period, setPeriod] = useState<"7" | "30" | "90">("30");
  const days = Number(period);

  const cur = useMemo(() => computePeriodStats(data, todayKey, days), [data, todayKey, days]);
  const prev = useMemo(() => computePeriodStats(data, addDays(todayKey, -days), days), [data, todayKey, days]);
  const series = useMemo(
    () => buildDailySeries(data.daily_logs, data.settings.habits, todayKey, days),
    [data.daily_logs, data.settings.habits, todayKey, days]
  );
  const insights = useMemo(() => computeInsights(data, todayKey), [data, todayKey]);

  const d = (a: number | null, b: number | null) => (a !== null && b !== null ? a - b : null);
  const hasData = Object.keys(data.daily_logs).length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Comparé aux {days} jours précédents.
        </p>
        <Segmented
          value={period}
          onChange={setPeriod}
          options={[
            { value: "7", label: "7 jours" },
            { value: "30", label: "30 jours" },
            { value: "90", label: "90 jours" },
          ]}
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <Stat
          label="Score moyen"
          value={cur.avgScore !== null ? `${cur.avgScore} %` : "—"}
          tone={cur.avgScore !== null && cur.avgScore >= DISCIPLINE_THRESHOLD_PCT ? "good" : "neutral"}
          delta={<Delta value={d(cur.avgScore, prev.avgScore)} suffix=" pt" digits={0} />}
        />
        <Stat
          label="Habitudes"
          value={cur.habitRate !== null ? `${cur.habitRate} %` : "—"}
          delta={<Delta value={d(cur.habitRate, prev.habitRate)} suffix=" pt" digits={0} />}
        />
        <Stat
          label="Priorités tenues"
          value={`${cur.fullExecDays}/${days}`}
          delta={<Delta value={cur.fullExecDays - prev.fullExecDays} digits={0} />}
        />
        <Stat
          label="Focus"
          value={`${(cur.focusMinutes / 60).toFixed(1)} h`}
          tone="focus"
          delta={<Delta value={(cur.focusMinutes - prev.focusMinutes) / 60} suffix=" h" />}
        />
        <Stat
          label="Sommeil moy."
          value={cur.avgSleep !== null ? `${cur.avgSleep} h` : "—"}
          delta={<Delta value={d(cur.avgSleep, prev.avgSleep)} suffix=" h" />}
        />
        <Stat
          label="Moral moy."
          value={cur.avgMood !== null ? `${cur.avgMood}/10` : "—"}
          delta={<Delta value={d(cur.avgMood, prev.avgMood)} />}
        />
      </div>

      {!hasData ? (
        <Card>
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title="Pas encore de données"
            text="Remplis l'onglet Aujourd'hui quelques jours : tes tendances apparaîtront ici. Tu peux aussi charger des données de démo dans les Paramètres."
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            <Card
              icon={<BarChart3 className="h-4 w-4" />}
              title="Score de discipline"
              subtitle={`Ligne = seuil de validation (${DISCIPLINE_THRESHOLD_PCT} %)`}
            >
              <div className="h-56">
                {hydrated && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={series} margin={{ top: 4, right: 0, left: -24, bottom: 0 }}>
                      <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis dataKey="label" tick={{ fill: "#5c6678", fontSize: 10 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={24} />
                      <YAxis domain={[0, 100]} tick={{ fill: "#5c6678", fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} {...tooltipStyle} formatter={(v) => [`${v} %`, "Score"]} />
                      <ReferenceLine y={DISCIPLINE_THRESHOLD_PCT} stroke="rgba(255,255,255,0.25)" strokeDasharray="4 4" />
                      <Bar dataKey="score" radius={[3, 3, 0, 0]} maxBarSize={18}>
                        {series.map((s) => (
                          <Cell
                            key={s.date}
                            fill={
                              s.score === null
                                ? "transparent"
                                : s.score >= DISCIPLINE_THRESHOLD_PCT
                                  ? "#34d399"
                                  : s.score >= 40
                                    ? "#fbbf24"
                                    : "#fb7185"
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>

            <BodyMindChart series={series} />
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            <InsightsCard insights={insights} className="lg:col-span-2" />
            <HabitsStatsCard className="lg:col-span-3" />
          </div>

          <HeatmapCard onOpenDay={onOpenDay} />
        </>
      )}

      <WeeklyReviewCard />
      <WinsCard onOpenDay={onOpenDay} />
    </div>
  );
}

/* ======================================================== Corps & esprit */

function BodyMindChart({ series }: { series: ReturnType<typeof buildDailySeries> }) {
  const { hydrated } = useCockpit();
  const [shown, setShown] = useState({ sleep: true, energy: true, mood: true, stress: false });
  const lines = [
    { key: "sleep" as const, label: "Sommeil (h)", color: "#60a5fa" },
    { key: "energy" as const, label: "Énergie", color: "#34d399" },
    { key: "mood" as const, label: "Moral", color: "#a78bfa" },
    { key: "stress" as const, label: "Stress", color: "#fbbf24" },
  ];
  return (
    <Card icon={<Activity className="h-4 w-4" />} title="Corps & esprit" subtitle="Clique sur une courbe pour l'afficher ou la masquer.">
      <div className="mb-3 flex flex-wrap gap-1.5">
        {lines.map((l) => (
          <button
            key={l.key}
            type="button"
            onClick={() => setShown((s) => ({ ...s, [l.key]: !s[l.key] }))}
            className={cx(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
              shown[l.key] ? "border-line-strong text-ink" : "border-line text-faint"
            )}
          >
            <span className="h-2 w-2 rounded-full" style={{ background: shown[l.key] ? l.color : "#5c6678" }} />
            {l.label}
          </button>
        ))}
      </div>
      <div className="h-48">
        {hydrated && (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "#5c6678", fontSize: 10 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={24} />
              <YAxis domain={[0, 10]} tick={{ fill: "#5c6678", fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip {...tooltipStyle} />
              {lines
                .filter((l) => shown[l.key])
                .map((l) => (
                  <Line
                    key={l.key}
                    type="monotone"
                    dataKey={l.key}
                    name={l.label}
                    stroke={l.color}
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                  />
                ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}

/* ============================================================== Insights */

function InsightsCard({ insights, className }: { insights: ReturnType<typeof computeInsights>; className?: string }) {
  return (
    <Card className={className} icon={<Lightbulb className="h-4 w-4" />} title="Ce que tes données disent" subtitle="Sur les 60 derniers jours">
      {insights.length === 0 ? (
        <p className="text-sm text-muted">Il faut environ une semaine de données pour voir apparaître des tendances.</p>
      ) : (
        <ul className="space-y-2.5">
          {insights.map((i, idx) => (
            <li
              key={idx}
              className={cx(
                "rounded-xl border-l-2 bg-canvas/40 px-3.5 py-2.5 text-sm leading-relaxed",
                i.tone === "positive" ? "border-good" : i.tone === "warning" ? "border-warn" : "border-info"
              )}
            >
              {i.text}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ========================================================== Habit stats */

function HabitsStatsCard({ className }: { className?: string }) {
  const { data, todayKey } = useCockpit();
  const active = useMemo(() => data.settings.habits.filter((h) => !h.archived), [data.settings.habits]);
  const streaks = useMemo(() => computeHabitStreaks(data.daily_logs, active, todayKey), [data.daily_logs, active, todayKey]);
  return (
    <Card className={className} icon={<Flame className="h-4 w-4" />} title="Habitudes" subtitle="Régularité sur 30 jours, série actuelle et record">
      {active.length === 0 ? (
        <p className="text-sm text-muted">Aucune habitude active.</p>
      ) : (
        <ul className="space-y-4">
          {active.map((h) => {
            const s = streaks[h.id];
            const rate = Math.round(((s?.completed30d ?? 0) / 30) * 100);
            return (
              <li key={h.id}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">{h.label}</span>
                  <span className="flex shrink-0 items-center gap-3 text-[11px] tabular-nums text-muted">
                    <span className="inline-flex items-center gap-1 text-warn">
                      <Flame className="h-3 w-3" />
                      {s?.current ?? 0}
                    </span>
                    <span>record {s?.best ?? 0}</span>
                    <span className="w-9 text-right font-mono text-ink">{rate} %</span>
                  </span>
                </div>
                <ProgressBar value={rate} tone={rate >= 70 ? "good" : rate >= 40 ? "warn" : "bad"} />
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* ============================================================== Heatmap */

const HEAT = ["bg-white/[0.04]", "bg-good/20", "bg-good/40", "bg-good/70", "bg-good"];

function HeatmapCard({ onOpenDay }: { onOpenDay: (date: string) => void }) {
  const { data, todayKey, hydrated } = useCockpit();
  const [hover, setHover] = useState<HeatmapDay | null>(null);
  const cols = useMemo(
    () => buildAnnualHeatmap(data.daily_logs, data.settings.habits, todayKey, 53),
    [data.daily_logs, data.settings.habits, todayKey]
  );

  const monthLabels = cols.map((col, i) => {
    const first = col[0].date;
    const prevMonth = i > 0 ? cols[i - 1][0].date.slice(5, 7) : null;
    return first.slice(5, 7) !== prevMonth
      ? parseDateKey(first).toLocaleDateString("fr-FR", { month: "short" }).replace(".", "")
      : "";
  });

  return (
    <Card
      icon={<CalendarDays className="h-4 w-4" />}
      title="Ton année de discipline"
      subtitle={
        hover
          ? `${formatFullDateFr(hover.date)} · ${hover.completedCount}/${hover.totalCount} (${hover.scorePct} %)`
          : "Chaque case = un jour. Clique pour l'ouvrir."
      }
    >
      {hydrated && (
        <div className="no-scrollbar overflow-x-auto">
          <div className="inline-flex flex-col gap-1">
            <div className="flex gap-[3px] pl-0 text-[10px] text-faint">
              {monthLabels.map((l, i) => (
                <span key={i} className="w-[11px] overflow-visible whitespace-nowrap">
                  {l}
                </span>
              ))}
            </div>
            <div className="flex gap-[3px]" onMouseLeave={() => setHover(null)}>
              {cols.map((col, ci) => (
                <div key={ci} className="flex flex-col gap-[3px]">
                  {col.map((day) => {
                    const future = day.date > todayKey;
                    return (
                      <button
                        key={day.date}
                        type="button"
                        disabled={future}
                        onMouseEnter={() => setHover(day)}
                        onFocus={() => setHover(day)}
                        onClick={() => onOpenDay(day.date)}
                        aria-label={`${day.date} : ${day.scorePct} %`}
                        className={cx(
                          "h-[11px] w-[11px] rounded-[3px] transition hover:ring-1 hover:ring-white/50",
                          future ? "bg-transparent" : HEAT[day.level],
                          day.date === todayKey && "ring-1 ring-white/60"
                        )}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[10px] text-faint">
        Moins
        {HEAT.map((c, i) => (
          <span key={i} className={cx("h-[11px] w-[11px] rounded-[3px]", c)} />
        ))}
        Plus
      </div>
    </Card>
  );
}

/* ========================================================= Weekly review */

function WeeklyReviewCard() {
  const { data, todayKey, updateWeeklyReview } = useCockpit();
  const [offset, setOffset] = useState(0);
  const monday = addDays(getMondayOf(todayKey), -7 * offset);
  const sunday = addDays(monday, 6);
  const endKey = sunday > todayKey ? todayKey : sunday;
  const weekKey = getIsoWeekKey(parseDateKey(monday));
  const prevWeekKey = getIsoWeekKey(parseDateKey(addDays(monday, -7)));

  const spanDays =
    Math.round((parseDateKey(endKey).getTime() - parseDateKey(monday).getTime()) / 86400000) + 1;
  const stats = computePeriodStats(data, endKey, Math.max(1, spanDays));
  const review = data.weekly_reviews[weekKey];
  const prevAdjustment = data.weekly_reviews[prevWeekKey]?.adjustment;

  const set = (patch: Parameters<typeof updateWeeklyReview>[1]) => updateWeeklyReview(weekKey, patch);

  // Bilan business : contacts et rendez-vous de la semaine, d'après le CRM « Prospects ».
  const crmContacts = countReached(data.prospects, "contacte", monday, sunday);
  const crmMeetings = countReached(data.prospects, "rdv", monday, sunday);
  const crmHint = (stored: number | null | undefined, crm: number) =>
    stored === null || stored === undefined ? "depuis tes prospects" : stored !== crm ? `prospects : ${crm}` : undefined;

  return (
    <Card
      id="weekly"
      icon={<CalendarRange className="h-4 w-4" />}
      title="Bilan de la semaine"
      subtitle={`Semaine ${weekKey.split("-W")[1]} · du ${formatShortDateFr(monday)} au ${formatShortDateFr(sunday)}`}
      action={
        <div className="flex items-center">
          <IconButton label="Semaine précédente" onClick={() => setOffset((o) => o + 1)}>
            <ChevronLeft className="h-4 w-4" />
          </IconButton>
          <IconButton label="Semaine suivante" onClick={() => setOffset((o) => Math.max(0, o - 1))} disabled={offset === 0}>
            <ChevronRight className="h-4 w-4" />
          </IconButton>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Stat label="Score moyen" value={stats.avgScore !== null ? `${stats.avgScore} %` : "—"} tone={stats.avgScore !== null && stats.avgScore >= DISCIPLINE_THRESHOLD_PCT ? "good" : "neutral"} />
        <Stat label="Priorités tenues" value={`${stats.fullExecDays}/7`} />
        <Stat label="Focus" value={`${(stats.focusMinutes / 60).toFixed(1)} h`} tone="focus" />
        <Stat
          label="Épargne nette"
          value={`${stats.income - stats.expense >= 0 ? "+" : ""}${formatCurrencyEUR(stats.income - stats.expense)}`}
          tone={stats.income - stats.expense >= 0 ? "good" : "bad"}
        />
      </div>

      {prevAdjustment && (
        <div className="mt-4 rounded-xl border border-info/25 bg-info/[0.06] p-3.5 text-sm">
          <p className="text-[11px] font-medium uppercase tracking-wider text-info">Ton engagement de la semaine d&apos;avant</p>
          <p className="mt-1 text-ink">{prevAdjustment}</p>
        </div>
      )}

      <div className="mt-5">
        <p className="mb-2 text-xs font-medium text-ink">Bilan business</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <NumberField
            label="Euros encaissés"
            value={review?.cash_in ?? null}
            onChange={(v) => set({ cash_in: v })}
            placeholder="0"
            suffix="€"
          />
          <NumberField
            label="Contacts envoyés"
            hint={crmHint(review?.contacts_sent, crmContacts)}
            value={review?.contacts_sent ?? crmContacts}
            onChange={(v) => set({ contacts_sent: v })}
          />
          <NumberField
            label="Rendez-vous obtenus"
            hint={crmHint(review?.meetings_booked, crmMeetings)}
            value={review?.meetings_booked ?? crmMeetings}
            onChange={(v) => set({ meetings_booked: v })}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-faint">Laisse un champ vide pour reprendre le chiffre de tes prospects.</p>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-muted">Note globale de la semaine</span>
              <span className="font-mono tabular-nums">{review?.rating ?? "—"}/10</span>
            </div>
            <ScalePicker value={review?.rating ?? null} onChange={(v) => set({ rating: v })} tone="info" />
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted">Ce qui a marché</p>
            <TextArea rows={3} value={review?.wins ?? ""} onChange={(e) => set({ wins: e.target.value })} placeholder="Tes victoires, tes progrès…" />
          </div>
        </div>
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted">Ce que j&apos;ai appris</p>
            <TextArea rows={3} value={review?.lessons ?? ""} onChange={(e) => set({ lessons: e.target.value })} placeholder="Ce qui a coincé et pourquoi" />
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium text-ink">
              1 ajustement pour la semaine prochaine <Badge tone="info" className="ml-1">engagement</Badge>
            </p>
            <input
              value={review?.adjustment ?? ""}
              onChange={(e) => set({ adjustment: e.target.value })}
              placeholder="Une seule chose, concrète et mesurable"
              className={inputClass}
            />
          </div>
        </div>
      </div>
    </Card>
  );
}

/** Champ numérique : garde la saisie en cours, vide = null. */
function NumberField({
  label,
  hint,
  value,
  onChange,
  placeholder,
  suffix,
}: {
  label: string;
  hint?: string;
  value: number | null;
  onChange: (v: number | null) => void;
  placeholder?: string;
  suffix?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  return (
    <Field label={label} hint={hint}>
      <div className="relative">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          value={text ?? (value === null ? "" : String(value))}
          placeholder={placeholder}
          onFocus={() => setText(value === null ? "" : String(value))}
          onBlur={() => setText(null)}
          onChange={(e) => {
            setText(e.target.value);
            const n = Number(e.target.value);
            onChange(e.target.value === "" || !Number.isFinite(n) ? null : Math.max(0, n));
          }}
          className={cx(inputClass, "tabular-nums", suffix && "pr-8")}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-faint">{suffix}</span>}
      </div>
    </Field>
  );
}

/* ================================================================= Wins */

function WinsCard({ onOpenDay }: { onOpenDay: (date: string) => void }) {
  const { data } = useCockpit();
  const wins = useMemo(
    () =>
      Object.values(data.daily_logs)
        .filter((l) => l.win?.trim())
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 8),
    [data.daily_logs]
  );
  return (
    <Card icon={<Trophy className="h-4 w-4" />} title="Tes dernières victoires" subtitle="À relire les jours sans motivation.">
      {wins.length === 0 ? (
        <p className="text-sm text-muted">Note une victoire chaque soir dans ton bilan : elles s&apos;accumuleront ici.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {wins.map((l) => (
            <li key={l.date}>
              <button
                type="button"
                onClick={() => onOpenDay(l.date)}
                className="flex w-full items-start gap-3 rounded-xl border border-line bg-canvas/40 px-3.5 py-2.5 text-left transition hover:border-line-strong"
              >
                <Trophy className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-ink">{l.win}</span>
                  <span className="text-[11px] text-faint">{formatShortDateFr(l.date)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
