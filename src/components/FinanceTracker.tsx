"use client";

import React, { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Plus,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { computeFinanceMetrics } from "@/lib/analytics";
import { formatCurrencyEUR, formatShortDateFr, parseDateKey } from "@/lib/date";
import type { TransactionType } from "@/types/cockpit";

const INCOME_CATEGORIES = ["Salaire", "Mission", "Freelance", "Vente", "Autre"];
const EXPENSE_CATEGORIES = [
  "Loyer",
  "Courses",
  "Transport",
  "Loisirs",
  "Factures",
  "Santé",
  "Autre",
];

export function FinanceTracker({ compact = false }: { compact?: boolean }) {
  const { data, todayKey, addTransaction, deleteTransaction } = useCockpit();

  const [txType, setTxType] = useState<TransactionType>("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Courses");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");

  const effectiveDate = date || todayKey;

  const metrics = useMemo(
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

  const maxTarget = sortedMilestones[sortedMilestones.length - 1]?.target || 20000;
  const overallProgressPct = Math.min(
    100,
    Math.max(0, (metrics.totalSaved / maxTarget) * 100)
  );
  const nextMilestone = sortedMilestones.find((m) => metrics.totalSaved < m.target);

  const handleTypeSwitch = (next: TransactionType) => {
    setTxType(next);
    setCategory(next === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!amount || Number.isNaN(numeric) || numeric <= 0) return;

    addTransaction({
      type: txType,
      amount: numeric,
      category,
      date: effectiveDate,
      note: note.trim(),
    });
    setAmount("");
    setNote("");
  };

  const recentTx = useMemo(
    () =>
      [...data.transactions]
        .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
        .slice(0, compact ? 4 : 20),
    [data.transactions, compact]
  );

  return (
    <section className="rounded-2xl border border-white/[0.06] bg-[#121722] p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
            <Wallet className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Tracker Financier & Épargne
            </h2>
            <p className="text-xs text-[#8B9BB4]">
              Paliers de sécurité & mouvements temps réel
            </p>
          </div>
        </div>
        {nextMilestone && (
          <span className="rounded-full bg-emerald-500/10 px-3 py-1 font-mono text-xs font-medium tabular-nums text-emerald-300">
            Reste {formatCurrencyEUR(Math.max(0, nextMilestone.target - metrics.totalSaved))} →{" "}
            {nextMilestone.label}
          </span>
        )}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-white/[0.025] p-4">
          <p className="text-xs font-medium text-[#8B9BB4]">Total épargné / Solde</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight tabular-nums text-emerald-400">
            {formatCurrencyEUR(metrics.totalSaved)}
          </p>
          <p className="mt-1 text-[11px] tabular-nums text-[#8B9BB4]">
            Base initiale : {formatCurrencyEUR(data.settings.finance_initial_balance)}
          </p>
        </div>

        <div className="rounded-xl bg-white/[0.025] p-4">
          <p className="text-xs font-medium text-[#8B9BB4]">Taux d&apos;épargne (mois)</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-bold tracking-tight tabular-nums ${
              metrics.savingsRate === null
                ? "text-slate-400"
                : metrics.savingsRate >= 25
                  ? "text-emerald-400"
                  : metrics.savingsRate >= 0
                    ? "text-sky-400"
                    : "text-rose-400"
            }`}
          >
            {metrics.savingsRate !== null ? `${metrics.savingsRate} %` : "—"}
          </p>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-[#8B9BB4]">
            +{formatCurrencyEUR(metrics.monthIncome)} / -{formatCurrencyEUR(metrics.monthExpense)}
          </p>
        </div>

        <div className="rounded-xl bg-white/[0.025] p-4">
          <p className="text-xs font-medium text-[#8B9BB4]">Flux net du mois</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-bold tracking-tight tabular-nums ${
              metrics.monthNet >= 0 ? "text-slate-100" : "text-rose-400"
            }`}
          >
            {metrics.monthNet >= 0 ? "+" : ""}
            {formatCurrencyEUR(metrics.monthNet)}
          </p>
          <p className="mt-1 text-[11px] tabular-nums text-[#8B9BB4]">
            {data.transactions.length} mouvement(s) enregistrés
          </p>
        </div>
      </div>

      {/* Milestone Gauge */}
      <div className="mt-5 rounded-xl bg-white/[0.025] p-4">
        <div className="mb-2.5 flex items-center justify-between text-xs">
          <span className="font-medium text-slate-200">Jauge des paliers</span>
          <span className="font-mono tabular-nums text-[#8B9BB4]">
            {Math.round(overallProgressPct)} % de {formatCurrencyEUR(maxTarget)}
          </span>
        </div>

        <div className="relative h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-500"
            style={{ width: `${overallProgressPct}%` }}
          />
          {sortedMilestones.map((m) => {
            const pos = Math.min(99, Math.max(2, (m.target / maxTarget) * 100));
            return (
              <div
                key={m.id}
                className="absolute top-0 bottom-0 w-0.5 bg-[#0B0E14]/80"
                style={{ left: `${pos}%` }}
              />
            );
          })}
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {sortedMilestones.map((m) => {
            const reached = metrics.totalSaved >= m.target;
            const pct = Math.min(100, Math.max(0, Math.round((metrics.totalSaved / m.target) * 100)));
            return (
              <div
                key={m.id}
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-xs ${
                  reached
                    ? "bg-emerald-500/12 text-emerald-200"
                    : "bg-[#0B0E14]/60 text-[#8B9BB4]"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${
                      reached ? "text-emerald-400" : "text-[#8B9BB4]/40"
                    }`}
                  />
                  <span className="font-medium">{m.label}</span>
                </div>
                <span className="font-mono font-semibold tabular-nums text-slate-200">
                  {formatCurrencyEUR(m.target)}{" "}
                  <span className="text-[10px] text-[#8B9BB4]">({pct}%)</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Transaction Form */}
      <form
        onSubmit={handleSubmit}
        className="mt-5 rounded-xl bg-white/[0.025] p-4"
      >
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#8B9BB4]">
            Saisie rapide d&apos;un mouvement
          </span>
          <div className="inline-flex rounded-xl bg-[#0B0E14] p-0.5">
            <button
              type="button"
              onClick={() => handleTypeSwitch("income")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                txType === "income"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "text-[#8B9BB4] hover:text-slate-200"
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              Entrée
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch("expense")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                txType === "expense"
                  ? "bg-rose-500/20 text-rose-300"
                  : "text-[#8B9BB4] hover:text-slate-200"
              }`}
            >
              <ArrowDownRight className="h-3.5 w-3.5" />
              Sortie
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-12">
          <input
            type="number"
            min="0.01"
            step="any"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Montant €"
            className="col-span-1 rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3 py-2 font-mono text-sm tabular-nums text-slate-100 placeholder-[#8B9BB4]/60 outline-none focus:border-emerald-500/60 sm:col-span-2"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="col-span-1 rounded-xl border border-white/[0.06] bg-[#0B0E14] px-2.5 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500/60 sm:col-span-3"
          >
            {(txType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={effectiveDate}
            onChange={(e) => setDate(e.target.value)}
            className="col-span-1 rounded-xl border border-white/[0.06] bg-[#0B0E14] px-2.5 py-2 text-xs text-slate-200 outline-none focus:border-emerald-500/60 sm:col-span-2"
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note courte..."
            className="col-span-1 rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 placeholder-[#8B9BB4]/60 outline-none focus:border-emerald-500/60 sm:col-span-3"
          />
          <button
            type="submit"
            className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-sm font-semibold text-[#0B0E14] transition hover:bg-emerald-400 sm:col-span-2"
          >
            <Plus className="h-4 w-4" />
            <span>Ajouter</span>
          </button>
        </div>
      </form>

      {/* Weekly Evolution Chart & Recent List */}
      <div className={`mt-5 grid grid-cols-1 gap-5 ${compact ? "" : "lg:grid-cols-12"}`}>
        <div
          className={`rounded-xl bg-white/[0.025] p-4 ${
            compact ? "" : "lg:col-span-7"
          }`}
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
              Évolution hebdomadaire (12 dernières semaines)
            </span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={metrics.weeklySeries}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="savingsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1E2638" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#8B9BB4"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#8B9BB4"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#121722",
                    borderColor: "rgba(255,255,255,0.08)",
                    borderRadius: "12px",
                    fontSize: "12px",
                    color: "#E6EDF7",
                  }}
                  formatter={(value) => [
                    formatCurrencyEUR(Number(value ?? 0)),
                    "Solde cumulé",
                  ]}
                  labelFormatter={(lbl) => `Semaine ${lbl}`}
                />
                <Area
                  type="monotone"
                  dataKey="balance"
                  stroke="#10B981"
                  strokeWidth={2}
                  fill="url(#savingsGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div
          className={`rounded-xl bg-white/[0.025] p-4 ${
            compact ? "" : "lg:col-span-5"
          }`}
        >
          <p className="mb-3 text-xs font-medium text-slate-200">
            Mouvements récents
          </p>
          {recentTx.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#8B9BB4]">
              Aucun mouvement saisi pour le moment.
            </p>
          ) : (
            <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
              {recentTx.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#0B0E14]/70 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-slate-200">{tx.category}</span>
                      <span className="text-[11px] tabular-nums text-[#8B9BB4]">
                        · {formatShortDateFr(tx.date)}
                      </span>
                    </div>
                    {tx.note && (
                      <p className="truncate text-[11px] text-[#8B9BB4]">{tx.note}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        tx.type === "income" ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {formatCurrencyEUR(tx.amount)}
                    </span>
                    <button
                      onClick={() => deleteTransaction(tx.id)}
                      className="rounded p-1 text-[#8B9BB4] transition hover:bg-rose-500/10 hover:text-rose-400"
                      title="Supprimer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
