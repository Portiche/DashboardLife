"use client";

import React, { useState } from "react";
import {
  Activity,
  Brain,
  CalendarCheck2,
  Database,
  LayoutDashboard,
  Layers,
  Wallet,
} from "lucide-react";
import { CockpitProvider, useCockpit } from "@/context/CockpitContext";
import type { CockpitTab } from "@/types/cockpit";
import { TopCapBanner } from "./TopCapBanner";
import { FinanceTracker } from "./FinanceTracker";
import { EnergyDiscipline } from "./EnergyDiscipline";
import { ProjectsExecution } from "./ProjectsExecution";
import { EveningJournal } from "./EveningJournal";
import { WeeklyReview } from "./WeeklyReview";
import { SettingsModal } from "./SettingsModal";
import { AuthModal } from "./AuthModal";

const TABS: Array<{
  id: CockpitTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "cockpit", label: "Cockpit Global", shortLabel: "Cockpit", icon: LayoutDashboard },
  { id: "projects", label: "Projets & 1-1-1", shortLabel: "1-1-1", icon: Layers },
  { id: "energy", label: "Énergie & Corps", shortLabel: "Énergie", icon: Activity },
  { id: "finance", label: "Finances", shortLabel: "Épargne", icon: Wallet },
  { id: "journal", label: "Journal Soir", shortLabel: "Soir", icon: Brain },
  { id: "weekly", label: "Bilan Hebdo", shortLabel: "Hebdo", icon: CalendarCheck2 },
];

function CockpitWorkspace() {
  const { data, loadDemoData } = useCockpit();
  const [activeTab, setActiveTab] = useState<CockpitTab>("cockpit");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  const isEmpty =
    data.transactions.length === 0 &&
    Object.keys(data.daily_logs).length === 0 &&
    data.projects.length === 0;

  return (
    <div className="min-h-screen bg-[#0B0E14] pb-24 text-[#E6EDF7] md:pb-10">
      <TopCapBanner
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main className="mx-auto max-w-7xl px-3 pt-4 sm:px-6">
        {/* Desktop & Tablet Tab Strip */}
        <nav
          aria-label="Modules du cockpit"
          className="mb-5 hidden flex-wrap items-center gap-1.5 rounded-xl border border-[#1E2638] bg-[#121722] p-1.5 md:flex"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-sky-500/15 text-sky-300 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.3)]"
                    : "text-[#8B9BB4] hover:bg-[#161D2B] hover:text-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Empty-state helper banner for first launch */}
        {isEmpty && (
          <div className="mb-4 flex flex-col justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-emerald-200">
                Cockpit prêt · Premier démarrage
              </p>
              <p className="text-xs text-emerald-300/80">
                Commencez à saisir votre journée ci-dessous, ou chargez un jeu de données fictives pour tester instantanément les courbes et jauges.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadDemoData()}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#0B0E14] transition hover:bg-emerald-400"
            >
              <Database className="h-4 w-4" />
              Charger des données test
            </button>
          </div>
        )}

        {/* Active Content */}
        {activeTab === "cockpit" && (
          <div className="space-y-5">
            <ProjectsExecution />
            <EveningJournal />
            <EnergyDiscipline />
            <FinanceTracker />
            <WeeklyReview />
          </div>
        )}

        {activeTab === "projects" && <ProjectsExecution />}
        {activeTab === "energy" && <EnergyDiscipline />}
        {activeTab === "finance" && <FinanceTracker />}
        {activeTab === "journal" && <EveningJournal />}
        {activeTab === "weekly" && <WeeklyReview />}
      </main>

      {/* Mobile / iPhone Bottom Tab Bar */}
      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#1E2638] bg-[#0B0E14]/95 px-1 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-6 gap-0.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium transition ${
                  active ? "text-sky-300" : "text-[#8B9BB4]"
                }`}
              >
                <Icon className={`h-4.5 w-4.5 ${active ? "text-sky-400" : ""}`} />
                <span className="truncate">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

export function CockpitShell() {
  return (
    <CockpitProvider>
      <CockpitWorkspace />
    </CockpitProvider>
  );
}
