"use client";

import React, { useEffect, useState } from "react";
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  Compass,
  Lock,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import {
  addDays,
  formatCountdownLabel,
  formatCurrencyEUR,
  formatRemaining48h,
  formatShortDateFr,
  getDaysRemaining,
} from "@/lib/date";
import type { ImpulseCategory } from "@/types/cockpit";

interface TopCapBannerProps {
  onOpenSettings: () => void;
  onOpenAuth: () => void;
}

const IMPULSE_CATEGORIES: ImpulseCategory[] = [
  "Achat important",
  "Déménagement",
  "Changement de cap",
  "Autre",
];

export function TopCapBanner({ onOpenSettings, onOpenAuth }: TopCapBannerProps) {
  const {
    data,
    hydrated,
    selectedDate,
    setSelectedDate,
    todayKey,
    syncStatus,
    user,
    supabaseEnabled,
    updateSettings,
    addImpulseDecision,
    resolveImpulseDecision,
    deleteImpulseDecision,
    forceRefreshRemote,
  } = useCockpit();

  const [nowMs, setNowMs] = useState<number>(0);
  const [showSasForm, setShowSasForm] = useState(false);
  const [showImpulseList, setShowImpulseList] = useState(true);
  const [editingTargetDate, setEditingTargetDate] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ImpulseCategory>("Achat important");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    const syncTimer = setTimeout(() => setNowMs(Date.now()), 0);
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => {
      clearTimeout(syncTimer);
      clearInterval(id);
    };
  }, []);

  const activePhase =
    data.settings.phases.find((p) => p.id === data.settings.active_phase_id) ??
    data.settings.phases[0];

  const daysRemaining =
    hydrated && activePhase
      ? getDaysRemaining(activePhase.target_date, todayKey)
      : null;
  const countdownText =
    daysRemaining !== null ? formatCountdownLabel(daysRemaining) : "J-—";

  const pendingDecisions = data.impulse_decisions.filter((d) => d.status === "pending");
  const resolvedDecisions = data.impulse_decisions.filter((d) => d.status !== "pending");

  const handleAddImpulse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const parsedAmount = amount.trim() ? Number(amount) : null;
    addImpulseDecision({
      title,
      category,
      amount: parsedAmount !== null && !Number.isNaN(parsedAmount) ? parsedAmount : null,
      note,
    });
    setTitle("");
    setAmount("");
    setNote("");
    setShowSasForm(false);
    setShowImpulseList(true);
  };

  const renderSyncBadge = () => {
    if (syncStatus === "synced") {
      return (
        <button
          onClick={() => void forceRefreshRemote()}
          title={`Synchronisé (${user?.email ?? "Cloud"}) — Cliquer pour actualiser`}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span className="hidden sm:inline">Synchronisé</span>
          <Cloud className="h-3.5 w-3.5 sm:hidden" />
        </button>
      );
    }
    if (syncStatus === "syncing") {
      return (
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-sky-500/10 px-2.5 text-xs font-medium text-sky-300">
          <RefreshCw className="h-3 w-3 animate-spin" />
          <span className="hidden sm:inline">Synchro...</span>
        </span>
      );
    }
    if (syncStatus === "auth_required") {
      return (
        <button
          onClick={onOpenAuth}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20"
        >
          <CloudOff className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Connecter Cloud</span>
        </button>
      );
    }
    if (syncStatus === "error") {
      return (
        <button
          onClick={onOpenAuth}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-rose-500/10 px-2.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
        >
          <CloudOff className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Erreur synchro</span>
        </button>
      );
    }
    return (
      <button
        onClick={onOpenAuth}
        title={
          supabaseEnabled
            ? "Connecter Supabase"
            : "Sauvegarde locale navigateur (Supabase non configuré)"
        }
        className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.04] px-2.5 text-xs font-medium text-[#8B9BB4] transition hover:bg-white/[0.08] hover:text-slate-200"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
        <span className="hidden sm:inline">Mode Local</span>
      </button>
    );
  };

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#0B0E14]/90 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Brand + Phase + J-X */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-400">
              <Compass className="h-4 w-4" />
            </div>

            <div className="flex min-w-0 items-center gap-1.5 rounded-xl bg-white/[0.035] px-2.5 py-1.5">
              <select
                aria-label="Phase active"
                value={activePhase?.id ?? ""}
                onChange={(e) =>
                  updateSettings((prev) => ({
                    ...prev,
                    active_phase_id: e.target.value,
                  }))
                }
                className="max-w-[140px] truncate bg-transparent text-xs font-medium text-slate-100 outline-none sm:max-w-[230px]"
              >
                {data.settings.phases.map((phase) => (
                  <option key={phase.id} value={phase.id} className="bg-[#121722] text-slate-100">
                    {phase.name}
                  </option>
                ))}
              </select>

              {activePhase && (
                <div className="flex items-center">
                  {editingTargetDate ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="date"
                        value={activePhase.target_date}
                        onChange={(e) => {
                          const newDate = e.target.value;
                          if (!newDate) return;
                          updateSettings((prev) => ({
                            ...prev,
                            phases: prev.phases.map((p) =>
                              p.id === activePhase.id ? { ...p, target_date: newDate } : p
                            ),
                          }));
                        }}
                        className="rounded-lg border border-white/[0.08] bg-[#0B0E14] px-1.5 py-0.5 text-xs text-slate-200 outline-none"
                      />
                      <button
                        onClick={() => setEditingTargetDate(false)}
                        className="rounded p-0.5 text-emerald-400 hover:bg-emerald-500/10"
                        title="Valider"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setEditingTargetDate(true)}
                      title={`Échéance : ${formatShortDateFr(activePhase.target_date)} (cliquer pour modifier)`}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono text-xs font-semibold tabular-nums transition ${
                        daysRemaining !== null && daysRemaining <= 14
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-sky-500/15 text-sky-300"
                      }`}
                    >
                      <Calendar className="h-3 w-3" />
                      <span>{countdownText}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Date Switcher, Sync, Sas 48h, Settings */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="flex h-8 items-center rounded-xl bg-white/[0.035] p-0.5">
              <button
                onClick={() => setSelectedDate(addDays(selectedDate, -1))}
                className="rounded-lg p-1.5 text-[#8B9BB4] transition hover:bg-white/[0.06] hover:text-slate-100"
                title="Jour précédent"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setSelectedDate(todayKey)}
                className="px-2 text-xs font-medium tabular-nums text-slate-200 transition hover:text-sky-300"
                title="Revenir à aujourd'hui"
              >
                {hydrated
                  ? selectedDate === todayKey
                    ? "Aujourd'hui"
                    : formatShortDateFr(selectedDate)
                  : "Aujourd'hui"}
              </button>
              <button
                onClick={() => setSelectedDate(addDays(selectedDate, 1))}
                disabled={selectedDate >= todayKey}
                className="rounded-lg p-1.5 text-[#8B9BB4] transition hover:bg-white/[0.06] hover:text-slate-100 disabled:opacity-30"
                title="Jour suivant"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {renderSyncBadge()}

            <button
              onClick={() => setShowSasForm((v) => !v)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition ${
                pendingDecisions.length > 0
                  ? "bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                  : "bg-white/[0.035] text-slate-200 hover:bg-white/[0.07] hover:text-amber-300"
              }`}
              title="Sas anti-impulsion 48h"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sas 48h</span>
              {pendingDecisions.length > 0 && (
                <span className="rounded-full bg-amber-500/25 px-1.5 font-mono text-[10px] font-bold tabular-nums text-amber-200">
                  {pendingDecisions.length}
                </span>
              )}
            </button>

            <button
              onClick={onOpenSettings}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.035] text-[#8B9BB4] transition hover:bg-white/[0.08] hover:text-slate-100"
              title="Paramètres, données test & sauvegarde JSON"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Sas Anti-Impulsion (48h) Quick Form */}
        {showSasForm && (
          <form
            onSubmit={handleAddImpulse}
            className="mt-3 rounded-2xl border border-amber-500/25 bg-[#121722] p-4"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <ShieldAlert className="h-4 w-4" />
                <span>Sas anti-impulsion · Délai de 48 heures</span>
              </div>
              <button
                type="button"
                onClick={() => setShowSasForm(false)}
                className="text-[#8B9BB4] hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Décision impulsive à geler 48h..."
                className="rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 placeholder-[#8B9BB4]/60 outline-none focus:border-amber-500/60 sm:col-span-5"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ImpulseCategory)}
                className="rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500/60 sm:col-span-3"
              >
                {IMPULSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Coût € (opt.)"
                className="rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3 py-2 font-mono text-sm tabular-nums text-slate-100 placeholder-[#8B9BB4]/60 outline-none focus:border-amber-500/60 sm:col-span-2"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-sm font-semibold text-[#0B0E14] transition hover:bg-amber-400 sm:col-span-2"
              >
                <Plus className="h-4 w-4" />
                <span>Geler 48h</span>
              </button>
            </div>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contexte / raison à froid (optionnel)..."
              className="mt-2.5 w-full rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3 py-2 text-xs text-slate-200 placeholder-[#8B9BB4]/60 outline-none focus:border-amber-500/60"
            />
          </form>
        )}

        {/* Pending 48h Decisions */}
        {(pendingDecisions.length > 0 || resolvedDecisions.length > 0) && showImpulseList && (
          <div className="mt-2.5 flex flex-col gap-2">
            {pendingDecisions.map((item) => {
              const status48 = formatRemaining48h(item.unlock_at, nowMs);
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/[0.06] bg-[#121722] px-3.5 py-2.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                          status48.unlocked
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {status48.unlocked ? (
                          <Unlock className="h-3 w-3" />
                        ) : (
                          <Lock className="h-3 w-3" />
                        )}
                        {status48.label}
                      </span>
                      <span className="rounded-md bg-white/[0.05] px-1.5 py-0.5 text-[11px] text-[#8B9BB4]">
                        {item.category}
                      </span>
                      {item.amount !== null && (
                        <span className="font-mono text-xs font-semibold tabular-nums text-slate-300">
                          {formatCurrencyEUR(item.amount)}
                        </span>
                      )}
                      <span className="truncate text-xs font-medium text-slate-100 sm:text-sm">
                        {item.title}
                      </span>
                    </div>
                    {!status48.unlocked && (
                      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full bg-amber-400 transition-all"
                          style={{ width: `${status48.progressPct}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      disabled={!status48.unlocked}
                      onClick={() => resolveImpulseDecision(item.id, "validated")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:bg-white/[0.03] disabled:text-[#8B9BB4]/40"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Validée</span>
                    </button>
                    <button
                      disabled={!status48.unlocked}
                      onClick={() => resolveImpulseDecision(item.id, "abandoned")}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:bg-white/[0.1] disabled:cursor-not-allowed disabled:bg-white/[0.03] disabled:text-[#8B9BB4]/40"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Abandonnée</span>
                    </button>
                    <button
                      onClick={() => deleteImpulseDecision(item.id)}
                      className="rounded-lg p-1 text-[#8B9BB4] transition hover:bg-rose-500/10 hover:text-rose-400"
                      title="Supprimer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {pendingDecisions.length === 0 && resolvedDecisions.length > 0 && (
              <div className="flex items-center justify-between rounded-xl bg-white/[0.025] px-3.5 py-2 text-xs text-[#8B9BB4]">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span className="truncate">
                    Sas 48h : {resolvedDecisions.length} traitée(s) · dernière :{" "}
                    <strong className="text-slate-200">{resolvedDecisions[0].title}</strong>
                  </span>
                </span>
                <button
                  onClick={() => setShowImpulseList(false)}
                  className="ml-2 shrink-0 text-[#8B9BB4] hover:text-slate-200"
                >
                  Masquer
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
