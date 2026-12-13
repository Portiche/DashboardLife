"use client";

import React, { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Check, Flag, PieChart, Plus, Receipt, Search, Trash2, TrendingUp, Landmark } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { computeExpenseBreakdown, computeFinanceMetrics, computeSavingsProjection } from "@/lib/analytics";
import { formatCurrencyEUR, formatShortDateFr, parseDateKey } from "@/lib/date";
import { Badge, Button, Card, cx, EmptyState, IconButton, inputClass, ProgressBar, Segmented, Stat } from "./ui";

const CATEGORY_COLORS = ["#34d399", "#60a5fa", "#a78bfa", "#fbbf24", "#fb7185", "#22d3ee", "#f472b6", "#94a3b8"];

export function FinanceView({ onAddTransaction, onImport }: { onAddTransaction: () => void; onImport: () => void }) {
  const { data, todayKey, hydrated } = useCockpit();

  const metrics = useMemo(
    () => computeFinanceMetrics(data.transactions, data.settings.finance_initial_balance, parseDateKey(todayKey)),
    [data.transactions, data.settings.finance_initial_balance, todayKey]
  );
  const milestones = useMemo(
    () => [...data.settings.finance_milestones].sort((a, b) => a.target - b.target),
    [data.settings.finance_milestones]
  );
  const next = milestones.find((m) => metrics.totalSaved < m.target) ?? null;
  const prevTarget = next ? milestones[milestones.indexOf(next) - 1]?.target ?? 0 : 0;
  const nextPct = next ? ((metrics.totalSaved - prevTarget) / Math.max(1, next.target - prevTarget)) * 100 : 100;

  const projection = useMemo(
    () => computeSavingsProjection(data.transactions, metrics.totalSaved, next?.target ?? null, todayKey),
    [data.transactions, metrics.totalSaved, next, todayKey]
  );

  const monthStart = `${todayKey.slice(0, 7)}-01`;
  const breakdown = useMemo(
    () => computeExpenseBreakdown(data.transactions, monthStart, todayKey),
    [data.transactions, monthStart, todayKey]
  );

  const monthLabel = hydrated
    ? parseDateKey(todayKey).toLocaleDateString("fr-FR", { month: "long" })
    : "ce mois";

  return (
    <div className="space-y-5">
      {/* Solde + KPIs */}
      <section className="animate-fade-up rounded-2xl border border-line bg-gradient-to-br from-surface-2 via-surface to-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-muted">Solde épargné</p>
            <p className="mt-1 font-mono text-4xl font-semibold tabular-nums tracking-tight text-ink sm:text-5xl">
              {formatCurrencyEUR(metrics.totalSaved)}
            </p>
            {projection.monthlyNet !== 0 && (
              <p className="mt-1.5 text-xs text-muted">
                Rythme moyen sur 90 j :{" "}
                <span className={projection.monthlyNet > 0 ? "text-good" : "text-bad"}>
                  {projection.monthlyNet > 0 ? "+" : ""}
                  {formatCurrencyEUR(projection.monthlyNet)} / mois
                </span>
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onImport}>
              <Landmark className="h-4 w-4" /> Importer un relevé
            </Button>
            <Button variant="primary" onClick={onAddTransaction}>
              <Plus className="h-4 w-4" /> Mouvement
            </Button>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Stat label={`Entrées · ${monthLabel}`} value={formatCurrencyEUR(metrics.monthIncome)} tone="good" />
          <Stat label={`Sorties · ${monthLabel}`} value={formatCurrencyEUR(metrics.monthExpense)} tone="bad" />
          <Stat
            label="Net du mois"
            value={`${metrics.monthNet >= 0 ? "+" : ""}${formatCurrencyEUR(metrics.monthNet)}`}
            tone={metrics.monthNet >= 0 ? "good" : "bad"}
          />
          <Stat
            label="Taux d'épargne"
            value={metrics.savingsRate !== null ? `${metrics.savingsRate} %` : "—"}
            tone={metrics.savingsRate === null ? "neutral" : metrics.savingsRate >= 20 ? "good" : metrics.savingsRate >= 0 ? "warn" : "bad"}
            hint={metrics.savingsRate !== null ? "cible : 20 % et plus" : "aucune entrée ce mois"}
          />
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Paliers */}
        <Card
          className="lg:col-span-2"
          icon={<Flag className="h-4 w-4" />}
          title="Paliers d'épargne"
          subtitle="Modifiables dans les Paramètres."
        >
          {next ? (
            <div className="mb-5 rounded-xl border border-line bg-canvas/40 p-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium">{next.label}</span>
                <span className="font-mono text-xs tabular-nums text-muted">{formatCurrencyEUR(next.target)}</span>
              </div>
              <ProgressBar className="mt-3" value={nextPct} height="h-2" />
              <div className="mt-2 flex justify-between text-[11px] text-muted">
                <span>Reste {formatCurrencyEUR(next.target - metrics.totalSaved)}</span>
                <span className="tabular-nums">{Math.round(nextPct)} %</span>
              </div>
              <p className="mt-3 text-xs text-muted">
                {projection.etaDate ? (
                  <>
                    Au rythme actuel, atteint vers le{" "}
                    <span className="font-medium text-ink">{formatShortDateFr(projection.etaDate)}</span>.
                  </>
                ) : (
                  "Épargne nette négative sur 90 j : pas de projection possible."
                )}
              </p>
            </div>
          ) : (
            <div className="mb-5 rounded-xl border border-good/30 bg-good/[0.07] p-4 text-sm text-good">
              Tous les paliers sont atteints. Fixe-toi le suivant 🚀
            </div>
          )}
          <ol className="space-y-2.5">
            {milestones.map((m) => {
              const reached = metrics.totalSaved >= m.target;
              return (
                <li key={m.id} className="flex items-center gap-3 text-sm">
                  <span
                    className={cx(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                      reached ? "bg-good text-canvas" : next?.id === m.id ? "border-2 border-good" : "border border-line-strong"
                    )}
                  >
                    {reached && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  <span className={cx("flex-1", reached ? "text-muted" : "text-ink")}>{m.label}</span>
                  <span className="font-mono text-xs tabular-nums text-muted">{formatCurrencyEUR(m.target)}</span>
                </li>
              );
            })}
          </ol>
        </Card>

        {/* Courbe */}
        <Card
          className="lg:col-span-3"
          icon={<TrendingUp className="h-4 w-4" />}
          title="Évolution du solde"
          subtitle="12 dernières semaines"
        >
          <div className="h-64">
            {hydrated && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.weeklySeries} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="balFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#34d399" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: "#5c6678", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    width={48}
                    tick={{ fill: "#5c6678", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))}
                  />
                  <Tooltip
                    cursor={{ stroke: "rgba(255,255,255,0.15)" }}
                    contentStyle={{ background: "#161b24", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, fontSize: 12 }}
                    labelStyle={{ color: "#8c95a6" }}
                    formatter={(v) => [formatCurrencyEUR(Number(v)), "Solde"]}
                  />
                  <Area type="monotone" dataKey="balance" stroke="#34d399" strokeWidth={2} fill="url(#balFill)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Répartition */}
        <Card
          className="lg:col-span-2"
          icon={<PieChart className="h-4 w-4" />}
          title="Où part l'argent"
          subtitle={`Dépenses de ${monthLabel}`}
        >
          {breakdown.items.length === 0 ? (
            <EmptyState title="Aucune dépense ce mois" text="Bien joué… ou pense à les saisir." />
          ) : (
            <>
              <div className="mb-4 flex h-2.5 overflow-hidden rounded-full">
                {breakdown.items.map((it, i) => (
                  <div
                    key={it.category}
                    style={{ width: `${it.pct}%`, background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }}
                    title={it.category}
                  />
                ))}
              </div>
              <ul className="space-y-2.5">
                {breakdown.items.map((it, i) => (
                  <li key={it.category} className="flex items-center gap-3 text-sm">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
                    <span className="flex-1 text-ink">{it.category}</span>
                    <span className="text-xs tabular-nums text-faint">{Math.round(it.pct)} %</span>
                    <span className="w-20 text-right font-mono text-xs tabular-nums text-muted">
                      {formatCurrencyEUR(it.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <TransactionsCard className="lg:col-span-3" onAdd={onAddTransaction} />
      </div>
    </div>
  );
}

function TransactionsCard({ className, onAdd }: { className?: string; onAdd: () => void }) {
  const { data, deleteTransaction } = useCockpit();
  const [filter, setFilter] = useState<"all" | "income" | "expense">("all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(15);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...data.transactions]
      .filter((t) => filter === "all" || t.type === filter)
      .filter((t) => !q || t.category.toLowerCase().includes(q) || t.note.toLowerCase().includes(q))
      .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
  }, [data.transactions, filter, query]);

  // Groupement par mois
  const groups = useMemo(() => {
    const out: Array<{ month: string; label: string; items: typeof filtered }> = [];
    for (const t of filtered.slice(0, limit)) {
      const month = t.date.slice(0, 7);
      let g = out.find((x) => x.month === month);
      if (!g) {
        g = {
          month,
          label: parseDateKey(`${month}-01`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }),
          items: [],
        };
        out.push(g);
      }
      g.items.push(t);
    }
    return out;
  }, [filtered, limit]);

  return (
    <Card
      className={className}
      icon={<Receipt className="h-4 w-4" />}
      title="Mouvements"
      subtitle={`${data.transactions.length} au total`}
      action={
        <Button size="sm" variant="ghost" onClick={onAdd}>
          <Plus className="h-3.5 w-3.5" /> Ajouter
        </Button>
      }
    >
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher…"
            className={cx(inputClass, "py-2 pl-8 text-xs")}
          />
        </div>
        <Segmented
          size="sm"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "Tout" },
            { value: "income", label: "Entrées" },
            { value: "expense", label: "Sorties" },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          title="Aucun mouvement"
          text="Saisis tes entrées et sorties pour suivre ton épargne réelle."
        />
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <div key={g.month}>
              <p className="mb-1 text-[11px] font-medium capitalize text-faint">{g.label}</p>
              <ul className="divide-y divide-line">
                {g.items.map((t) => (
                  <li key={t.id} className="group flex items-center gap-3 py-2.5">
                    <span
                      className={cx(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        t.type === "income" ? "bg-good/10 text-good" : "bg-bad/10 text-bad"
                      )}
                    >
                      {t.type === "income" ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-ink">{t.note || t.category}</p>
                      <p className="text-[11px] text-faint">
                        {t.category} · {formatShortDateFr(t.date)}
                      </p>
                    </div>
                    <span
                      className={cx(
                        "font-mono text-sm font-medium tabular-nums",
                        t.type === "income" ? "text-good" : "text-ink"
                      )}
                    >
                      {t.type === "income" ? "+" : "−"}
                      {formatCurrencyEUR(t.amount)}
                    </span>
                    <IconButton
                      label="Supprimer"
                      className="h-8 w-8 opacity-100 hover:text-bad sm:opacity-0 sm:group-hover:opacity-100"
                      onClick={() => deleteTransaction(t.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </IconButton>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {filtered.length > limit && (
            <Button variant="ghost" size="sm" className="w-full" onClick={() => setLimit((l) => l + 20)}>
              Voir plus ({filtered.length - limit})
            </Button>
          )}
        </div>
      )}
      {filter !== "all" && filtered.length > 0 && (
        <div className="mt-3 flex justify-end">
          <Badge tone={filter === "income" ? "good" : "bad"}>
            Total : {formatCurrencyEUR(filtered.reduce((s, t) => s + t.amount, 0))}
          </Badge>
        </div>
      )}
    </Card>
  );
}
