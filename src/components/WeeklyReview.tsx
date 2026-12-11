"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarCheck2,
  Check,
  Compass,
  Copy,
  Moon,
  Smile,
  Target,
  Wallet,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { computeWeeklySummary } from "@/lib/analytics";
import {
  formatCurrencyEUR,
  formatShortDateFr,
  getIsoWeekKey,
  parseDateKey,
} from "@/lib/date";

export function WeeklyReview() {
  const { data, selectedDate, updateWeeklyAdjustment } = useCockpit();
  const [copied, setCopied] = useState(false);

  const summary = useMemo(
    () => computeWeeklySummary(data, selectedDate),
    [data, selectedDate]
  );

  const weekKey = useMemo(
    () => getIsoWeekKey(parseDateKey(selectedDate)),
    [selectedDate]
  );

  const currentAdjustment = data.weekly_reviews[weekKey]?.adjustment ?? "";

  const handleCopyWeeklyMarkdown = async () => {
    const md = `# Bilan Hebdo Cockpit (${weekKey})
Période : ${formatShortDateFr(summary.startDate)} → ${formatShortDateFr(summary.endDate)}

- **Variation épargne (7j)** : ${summary.savingsDelta7d >= 0 ? "+" : ""}${formatCurrencyEUR(summary.savingsDelta7d)} (+${formatCurrencyEUR(summary.income7d)} / -${formatCurrencyEUR(summary.expense7d)})
- **Moral moyen** : ${summary.avgMood !== null ? `${summary.avgMood}/10` : "—"}
- **Sommeil moyen** : ${summary.avgSleep !== null ? `${summary.avgSleep} h` : "—"}
- **Taux de réussite habitudes** : ${summary.habitSuccessRate} %
- **Règle 1-1-1** : ${summary.rule111CompletedDays}/7 journées complètes (${summary.execTasksCompleted} actions validées)

## Détail des habitudes (7 jours)
${summary.habitBreakdown.map((h) => `- ${h.label} : ${h.daysDone}/7 (${h.rate} %)`).join("\n")}

## 1 ajustement pour la semaine prochaine
${currentAdjustment.trim() || "_Aucun ajustement défini._"}
`;
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <section className="rounded-2xl border border-[#1E2638] bg-[#121722] p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
            <CalendarCheck2 className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Bilan Hebdo (7 derniers jours)
            </h2>
            <p className="text-xs text-[#8B9BB4]">
              {formatShortDateFr(summary.startDate)} → {formatShortDateFr(summary.endDate)} ·{" "}
              <span className="font-mono">{weekKey}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyWeeklyMarkdown()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E2638] bg-[#0B0E14] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-amber-500/40 hover:text-amber-300"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-emerald-300">Copié</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copier bilan hebdo</span>
            </>
          )}
        </button>
      </div>

      {/* 4 Synthesis KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-[#8B9BB4]">
            <Wallet className="h-3.5 w-3.5 text-emerald-400" />
            <span>Variation épargne (7j)</span>
          </div>
          <p
            className={`mt-1.5 font-mono text-xl font-bold sm:text-2xl ${
              summary.savingsDelta7d >= 0 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {summary.savingsDelta7d >= 0 ? "+" : ""}
            {formatCurrencyEUR(summary.savingsDelta7d)}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[#8B9BB4]">
            +{formatCurrencyEUR(summary.income7d)} / -{formatCurrencyEUR(summary.expense7d)}
          </p>
        </div>

        <div className="rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-[#8B9BB4]">
            <Smile className="h-3.5 w-3.5 text-cyan-400" />
            <span>Moral moyen</span>
          </div>
          <p className="mt-1.5 font-mono text-xl font-bold text-cyan-300 sm:text-2xl">
            {summary.avgMood !== null ? `${summary.avgMood}/10` : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-[#8B9BB4]">
            Énergie : {summary.avgEnergy ?? "—"}/10 · Stress : {summary.avgStress ?? "—"}/10
          </p>
        </div>

        <div className="rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-[#8B9BB4]">
            <Moon className="h-3.5 w-3.5 text-sky-400" />
            <span>Sommeil moyen</span>
          </div>
          <p className="mt-1.5 font-mono text-xl font-bold text-sky-300 sm:text-2xl">
            {summary.avgSleep !== null ? `${summary.avgSleep} h` : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-[#8B9BB4]">Cible santé : 7.5 h / nuit</p>
        </div>

        <div className="rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-[#8B9BB4]">
            <Target className="h-3.5 w-3.5 text-emerald-400" />
            <span>Réussite habitudes</span>
          </div>
          <p className="mt-1.5 font-mono text-xl font-bold text-emerald-400 sm:text-2xl">
            {summary.habitSuccessRate} %
          </p>
          <p className="mt-0.5 text-[11px] text-[#8B9BB4]">
            1-1-1 complets : {summary.rule111CompletedDays}/7 j
          </p>
        </div>
      </div>

      {/* Per-habit breakdown + 1 Adjustment for next week */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3.5 lg:col-span-6">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#8B9BB4]">
            Détail discipline (7 jours)
          </p>
          <div className="space-y-2.5">
            {summary.habitBreakdown.map((h) => (
              <div key={h.id}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{h.label}</span>
                  <span className="font-mono text-[#8B9BB4]">
                    {h.daysDone}/7 j ({h.rate} %)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E2638]">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${h.rate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col rounded-xl border border-amber-500/30 bg-[#0B0E14] p-3.5 lg:col-span-6">
          <label className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
            <Compass className="h-3.5 w-3.5" />
            1 ajustement pour la semaine prochaine
          </label>
          <textarea
            rows={4}
            value={currentAdjustment}
            onChange={(e) => updateWeeklyAdjustment(weekKey, e.target.value)}
            placeholder="Un seul changement concret et réaliste à tester dès lundi..."
            className="w-full flex-1 resize-none rounded-lg border border-[#1E2638] bg-[#121722] px-3 py-2.5 text-sm leading-relaxed text-slate-100 placeholder-[#8B9BB4]/50 outline-none focus:border-amber-500/60"
          />
          <p className="mt-2 text-[11px] text-[#8B9BB4]">
            Principe anti-perfectionnisme : pas de liste de 10 résolutions. 1 seul levier à fort impact.
          </p>
        </div>
      </div>
    </section>
  );
}
