"use client";

import React, { useState } from "react";
import {
  Activity,
  Brain,
  CalendarCheck2,
  LayoutDashboard,
  Layers,
  Wallet,
} from "lucide-react";
import { CockpitProvider } from "@/context/CockpitContext";
import type { CockpitTab } from "@/types/cockpit";
import { TopCapBanner } from "./TopCapBanner";
import { CockpitOverview } from "./CockpitOverview";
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
  const [activeTab, setActiveTab] = useState<CockpitTab>("cockpit");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#0B0E14] pb-24 text-[#E6EDF7] md:pb-12">
      <TopCapBanner
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        {/* Desktop & Tablet Tab Strip */}
        <nav
          aria-label="Modules du cockpit"
          className="mb-6 hidden flex-wrap items-center gap-1 rounded-2xl border border-white/[0.06] bg-[#121722] p-1.5 md:inline-flex"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-white/[0.08] text-slate-100"
                    : "text-[#8B9BB4] hover:bg-white/[0.04] hover:text-slate-200"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-sky-400" : ""}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active View */}
        {activeTab === "cockpit" && <CockpitOverview />}
        {activeTab === "projects" && <ProjectsExecution />}
        {activeTab === "energy" && <EnergyDiscipline />}
        {activeTab === "finance" && <FinanceTracker />}
        {activeTab === "journal" && <EveningJournal />}
        {activeTab === "weekly" && <WeeklyReview />}
      </main>

      {/* Mobile / iPhone Bottom Tab Bar */}
      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-[#0B0E14]/95 px-1 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden"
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
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium transition ${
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
