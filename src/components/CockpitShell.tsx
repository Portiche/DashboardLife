"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Cloud,
  CloudOff,
  LifeBuoy,
  Compass,
  Route,
  Plus,
  RefreshCw,
  Settings,
  Sun,
  Target,
  Wallet,
} from "lucide-react";
import { CockpitProvider, useCockpit } from "@/context/CockpitContext";
import { FocusTimerProvider, useFocusTimer } from "@/context/FocusTimerContext";
import type { CockpitTab } from "@/types/cockpit";
import { addDays, formatFullDateFr, formatShortDateFr } from "@/lib/date";
import { TodayView } from "./TodayView";
import { PlanView } from "./PlanView";
import { SosModal } from "./SosModal";
import { GUIDE_STORAGE_KEY, OnboardingModal } from "./OnboardingModal";
import { FinanceView } from "./FinanceView";
import { ProgressView } from "./ProgressView";
import { JourneyView } from "./JourneyView";
import { BankImportModal } from "./BankImportModal";
import { QuickActionsSheet } from "./QuickActions";
import { IntegrationsBridge } from "./IntegrationsBridge";
import { Toaster } from "./Toaster";
import { SettingsModal } from "./SettingsModal";
import { AuthModal } from "./AuthModal";
import { QuickTransactionModal } from "./QuickTransactionModal";
import { cx } from "./ui";

const TABS: Array<{
  id: CockpitTab;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "today", label: "Aujourd'hui", hint: "Un jour à la fois", icon: Sun },
  { id: "plan", label: "Mon cap", hint: "Où je vais, et comment", icon: Compass },
  { id: "progress", label: "Mon parcours", hint: "D'où je viens, le chemin parcouru", icon: Route },
  { id: "finances", label: "Finances", hint: "Épargne et dépenses", icon: Wallet },
];

function SyncPill({ onOpenAuth, compact = false }: { onOpenAuth: () => void; compact?: boolean }) {
  const { syncStatus, user, supabaseEnabled, forceRefreshRemote } = useCockpit();

  const map = {
    synced: { dot: "bg-good", label: "Synchronisé", icon: Cloud },
    syncing: { dot: "bg-info", label: "Synchro…", icon: RefreshCw },
    auth_required: { dot: "bg-warn", label: "Se connecter", icon: CloudOff },
    error: { dot: "bg-bad", label: "Erreur de synchro", icon: CloudOff },
    local: { dot: "bg-faint", label: supabaseEnabled ? "Local" : "Mode local", icon: CloudOff },
  } as const;
  const s = map[syncStatus];
  const Icon = s.icon;

  return (
    <button
      type="button"
      onClick={() => (syncStatus === "synced" ? void forceRefreshRemote() : onOpenAuth())}
      title={syncStatus === "synced" ? `Connecté (${user?.email ?? "cloud"}) · cliquer pour actualiser` : s.label}
      className={cx(
        "inline-flex items-center gap-2 rounded-xl text-xs text-muted transition hover:bg-white/[0.05] hover:text-ink",
        compact ? "h-9 w-9 justify-center" : "h-9 w-full px-3"
      )}
    >
      {compact ? (
        <span className="relative">
          <Icon className={cx("h-4 w-4", syncStatus === "syncing" && "animate-spin")} />
          <span className={cx("absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full", s.dot)} />
        </span>
      ) : (
        <>
          <span className={cx("h-1.5 w-1.5 rounded-full", s.dot, syncStatus === "syncing" && "animate-pulse")} />
          <span className="truncate">{s.label}</span>
        </>
      )}
    </button>
  );
}

function DayNavigator() {
  const { hydrated, selectedDate, setSelectedDate, todayKey } = useCockpit();
  const isToday = selectedDate === todayKey;
  return (
    <div className="flex h-9 items-center rounded-xl border border-line bg-surface/80 p-0.5">
      <button
        type="button"
        onClick={() => setSelectedDate(addDays(selectedDate, -1))}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-white/[0.06] hover:text-ink"
        aria-label="Jour précédent"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => setSelectedDate(todayKey)}
        title="Revenir à aujourd'hui"
        className={cx(
          "min-w-[92px] px-1.5 text-xs font-medium tabular-nums transition",
          isToday ? "text-ink" : "text-warn hover:text-ink"
        )}
      >
        {!hydrated || isToday ? "Aujourd'hui" : formatShortDateFr(selectedDate)}
      </button>
      <button
        type="button"
        onClick={() => setSelectedDate(addDays(selectedDate, 1))}
        disabled={selectedDate >= todayKey}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-white/[0.06] hover:text-ink disabled:opacity-25"
        aria-label="Jour suivant"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

function TimerChip({ onClick }: { onClick: () => void }) {
  const { running, started, secondsLeft } = useFocusTimer();
  if (!started) return null;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-9 items-center gap-2 rounded-xl border border-focus/30 bg-focus/10 px-3 font-mono text-xs font-semibold tabular-nums text-focus transition hover:bg-focus/20"
    >
      <span className={cx("h-1.5 w-1.5 rounded-full bg-focus", running && "animate-pulse")} />
      {mm}:{ss}
    </button>
  );
}

function CockpitWorkspace() {
  const { hydrated, selectedDate, setSelectedDate } = useCockpit();
  const [activeTab, setActiveTab] = useState<CockpitTab>("today");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [txOpen, setTxOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [txType, setTxType] = useState<"expense" | "income">("expense");
  const [quickOpen, setQuickOpen] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);
  const openTx = useCallback((t: "expense" | "income" = "expense") => {
    setTxType(t);
    setTxOpen(true);
  }, []);

  // Guide de démarrage à la première visite
  useEffect(() => {
    if (!hydrated) return;
    if (!window.localStorage.getItem(GUIDE_STORAGE_KEY)) queueMicrotask(() => setGuideOpen(true));
  }, [hydrated]);

  // Mémorise l'onglet dans l'URL (#finances…) pour garder sa place au rechargement
  useEffect(() => {
    const apply = () => {
      const fromHash = window.location.hash.replace("#", "") as CockpitTab;
      if (TABS.some((t) => t.id === fromHash)) queueMicrotask(() => setActiveTab(fromHash));
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, []);

  const goTo = useCallback((tab: CockpitTab, anchor?: string) => {
    setActiveTab(tab);
    window.history.replaceState(null, "", `#${tab}`);
    if (anchor) {
      setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  // Raccourcis clavier : 1-4 pour changer d'onglet, N pour un mouvement
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < TABS.length) goTo(TABS[idx].id);
      if (e.key.toLowerCase() === "n") setTxOpen(true);
      if (e.key.toLowerCase() === "a") setQuickOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo]);

  const current = TABS.find((t) => t.id === activeTab)!;
  const showDayNav = activeTab === "today";

  return (
    <div className="app-backdrop min-h-screen overflow-x-hidden text-ink">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-canvas/80 px-3 py-5 backdrop-blur-xl lg:flex">
        <div className="mb-8 flex items-center gap-2.5 px-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-good to-info text-canvas">
            <Target className="h-4 w-4" strokeWidth={2.5} />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight">Cockpit</p>
            <p className="text-[11px] text-faint">Discipline & progression</p>
          </div>
        </div>

        <nav aria-label="Navigation principale" className="space-y-1">
          {TABS.map((tab, i) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => goTo(tab.id)}
                className={cx(
                  "group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition",
                  active ? "bg-white/[0.07] text-ink" : "text-muted hover:bg-white/[0.04] hover:text-ink"
                )}
              >
                <Icon className={cx("h-4 w-4", active ? "text-good" : "text-faint group-hover:text-muted")} />
                <span className="flex-1 font-medium">{tab.label}</span>
                <kbd className="hidden rounded border border-line px-1.5 font-mono text-[10px] text-faint group-hover:inline">
                  {i + 1}
                </kbd>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setSosOpen(true)}
          className="mt-6 flex items-center gap-2 rounded-xl border border-info/25 bg-info/[0.06] px-3 py-2.5 text-sm text-info transition hover:bg-info/[0.12]"
        >
          <LifeBuoy className="h-4 w-4" />
          <span className="flex-1 text-left">Coup de mou ?</span>
        </button>

        <button
          type="button"
          onClick={() => setTxOpen(true)}
          className="mt-2 flex items-center gap-2 rounded-xl border border-dashed border-line px-3 py-2.5 text-sm text-muted transition hover:border-line-strong hover:text-ink"
        >
          <Plus className="h-4 w-4" />
          <span className="flex-1 text-left">Mouvement €</span>
          <kbd className="rounded border border-line px-1.5 font-mono text-[10px] text-faint">N</kbd>
        </button>

        <div className="mt-auto space-y-1 border-t border-line pt-4">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="flex h-9 w-full items-center gap-2 rounded-xl px-3 text-xs text-muted transition hover:bg-white/[0.05] hover:text-ink"
          >
            <CircleHelp className="h-3.5 w-3.5" />
            Comment ça marche ?
          </button>
          <SyncPill onOpenAuth={() => setAuthOpen(true)} />
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex h-9 w-full items-center gap-2 rounded-xl px-3 text-xs text-muted transition hover:bg-white/[0.05] hover:text-ink"
          >
            <Settings className="h-3.5 w-3.5" />
            Paramètres & données
          </button>
        </div>
      </aside>

      <div className="lg:pl-60">
        {/* Header */}
        <header className="sticky top-0 z-20 border-b border-line bg-canvas/75 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">{current.label}</h1>
              <p className={cx("truncate text-xs text-muted", activeTab === "today" && "first-letter:uppercase")}>
                {activeTab === "today" && hydrated ? formatFullDateFr(selectedDate) : current.hint}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <TimerChip onClick={() => goTo("today", "focus")} />
              {showDayNav && <DayNavigator />}
              <div className="flex items-center lg:hidden">
                <button
                  type="button"
                  onClick={() => setSosOpen(true)}
                  aria-label="Coup de mou"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-info transition hover:bg-white/[0.05]"
                >
                  <LifeBuoy className="h-4 w-4" />
                </button>
                <SyncPill compact onOpenAuth={() => setAuthOpen(true)} />
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="Paramètres"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-muted transition hover:bg-white/[0.05] hover:text-ink"
                >
                  <Settings className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 pt-5 pb-32 sm:px-6 lg:pb-16">
          <div key={activeTab} className="animate-fade-up">
            {activeTab === "today" && (
              <TodayView
                onNavigate={goTo}
                onOpenSos={() => setSosOpen(true)}
                onExpense={() => openTx("expense")}
                onIncome={() => openTx("income")}
              />
            )}
            {activeTab === "plan" && <PlanView />}
            {activeTab === "finances" && <FinanceView onAddTransaction={() => openTx("expense")} onImport={() => setBankOpen(true)} />}
            {activeTab === "progress" && (
              <div className="space-y-5">
                <JourneyView />
                <div className="flex items-center gap-3 pt-4">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-faint">Mes tendances</span>
                  <span className="h-px flex-1 bg-line" />
                </div>
                <ProgressView
                  onOpenDay={(date) => {
                    setSelectedDate(date);
                    goTo("today");
                  }}
                />
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Barre d'onglets mobile */}
      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center px-2 pt-1.5 pb-1.5">
          {TABS.slice(0, 2).map((tab) => (
            <MobileTab key={tab.id} tab={tab} active={activeTab === tab.id} onClick={() => goTo(tab.id)} />
          ))}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              aria-label="Action rapide"
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-canvas shadow-lg shadow-black/40 transition active:scale-95"
            >
              <Plus className="h-5 w-5" strokeWidth={2.5} />
            </button>
          </div>
          {TABS.slice(2).map((tab) => (
            <MobileTab key={tab.id} tab={tab} active={activeTab === tab.id} onClick={() => goTo(tab.id)} />
          ))}
        </div>
      </nav>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenGuide={() => {
          setSettingsOpen(false);
          setGuideOpen(true);
        }}
        onOpenBankImport={() => {
          setSettingsOpen(false);
          setBankOpen(true);
        }}
      />
      <BankImportModal open={bankOpen} onClose={() => setBankOpen(false)} />
      <QuickActionsSheet
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        onExpense={() => openTx("expense")}
        onIncome={() => openTx("income")}
        onSos={() => setSosOpen(true)}
      />
      <IntegrationsBridge onExpense={() => openTx("expense")} onSos={() => setSosOpen(true)} />
      <Toaster />
      <SosModal open={sosOpen} onClose={() => setSosOpen(false)} onNavigate={goTo} />
      <OnboardingModal open={guideOpen} onClose={() => setGuideOpen(false)} />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      <QuickTransactionModal key={txType} initialType={txType} open={txOpen} onClose={() => setTxOpen(false)} />
    </div>
  );
}

function MobileTab({
  tab,
  active,
  onClick,
}: {
  tab: (typeof TABS)[number];
  active: boolean;
  onClick: () => void;
}) {
  const Icon = tab.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-medium transition",
        active ? "text-ink" : "text-faint"
      )}
    >
      <Icon className={cx("h-5 w-5", active && "text-good")} />
      <span className="truncate">{tab.label}</span>
    </button>
  );
}

export function CockpitShell() {
  return (
    <CockpitProvider>
      <FocusTimerProvider>
        <CockpitWorkspace />
      </FocusTimerProvider>
    </CockpitProvider>
  );
}
