"use client";

import React, { useRef, useState } from "react";
import {
  Check,
  Database,
  Download,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";

export function SettingsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    data,
    updateSettings,
    loadDemoData,
    clearAllData,
    exportJson,
    importJson,
  } = useCockpit();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!open) return null;

  const handleExportJson = () => {
    const raw = exportJson();
    const blob = new Blob([raw], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cockpit-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback("Sauvegarde JSON téléchargée.");
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importJson(text);
      setFeedback("Données JSON importées et synchronisées.");
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Erreur lors de l'import JSON."
      );
    } finally {
      e.target.value = "";
    }
  };

  const handleLoadDemo = async () => {
    await loadDemoData();
    setConfirmClear(false);
    setFeedback("Jeu de données test chargé (90 jours + finances + projets + sas 48h).");
  };

  const handleClearAll = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    await clearAllData();
    setConfirmClear(false);
    setFeedback("Toutes les données ont été effacées.");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#121722] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-white/[0.06] pb-3.5">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Paramètres du Cockpit & Sauvegardes
            </h2>
            <p className="text-xs text-[#8B9BB4]">
              Phases, paliers d&apos;épargne, données test et export JSON de secours
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#8B9BB4] hover:bg-white/[0.06] hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {feedback && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5" />
              {feedback}
            </span>
            <button onClick={() => setFeedback(null)} className="text-emerald-300">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Phases configuration */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8B9BB4]">
            Phases & Dates cibles (Compteur J-X)
          </h3>
          {data.settings.phases.map((phase) => (
            <div
              key={phase.id}
              className="grid grid-cols-1 gap-2 rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3 sm:grid-cols-12"
            >
              <input
                type="text"
                value={phase.name}
                onChange={(e) =>
                  updateSettings((prev) => ({
                    ...prev,
                    phases: prev.phases.map((p) =>
                      p.id === phase.id ? { ...p, name: e.target.value } : p
                    ),
                  }))
                }
                className="rounded-lg border border-[#1E2638] bg-[#121722] px-2.5 py-1.5 text-xs font-medium text-slate-100 outline-none focus:border-sky-500/60 sm:col-span-8"
              />
              <input
                type="date"
                value={phase.target_date}
                onChange={(e) =>
                  updateSettings((prev) => ({
                    ...prev,
                    phases: prev.phases.map((p) =>
                      p.id === phase.id ? { ...p, target_date: e.target.value } : p
                    ),
                  }))
                }
                className="rounded-lg border border-[#1E2638] bg-[#121722] px-2.5 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-sky-500/60 sm:col-span-4"
              />
            </div>
          ))}
        </div>

        {/* Finance Milestones & Initial Balance */}
        <div className="mt-5 space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8B9BB4]">
            Paramètres Financiers & Paliers (€)
          </h3>
          <div className="rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3">
            <label className="block text-xs text-[#8B9BB4]">
              Solde initial suivi (€)
            </label>
            <input
              type="number"
              step="1"
              value={data.settings.finance_initial_balance}
              onChange={(e) => {
                const v = Number(e.target.value);
                updateSettings((prev) => ({
                  ...prev,
                  finance_initial_balance: Number.isNaN(v) ? 0 : v,
                }));
              }}
              className="mt-1 w-full rounded-lg border border-[#1E2638] bg-[#121722] px-3 py-1.5 font-mono text-sm text-emerald-300 outline-none focus:border-emerald-500/60"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {data.settings.finance_milestones.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3"
              >
                <input
                  type="text"
                  value={m.label}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      finance_milestones: prev.finance_milestones.map((item) =>
                        item.id === m.id ? { ...item, label: e.target.value } : item
                      ),
                    }))
                  }
                  className="w-full rounded border border-[#1E2638] bg-[#121722] px-2 py-1 text-xs font-medium text-slate-200 outline-none"
                />
                <input
                  type="number"
                  min="1"
                  step="100"
                  value={m.target}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    updateSettings((prev) => ({
                      ...prev,
                      finance_milestones: prev.finance_milestones.map((item) =>
                        item.id === m.id
                          ? { ...item, target: Number.isNaN(v) ? 0 : v }
                          : item
                      ),
                    }));
                  }}
                  className="mt-1.5 w-full rounded border border-[#1E2638] bg-[#121722] px-2 py-1 font-mono text-xs text-emerald-300 outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Demo Data & Backup JSON */}
        <div className="mt-5 space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8B9BB4]">
            Données Test & Sauvegarde JSON de secours
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void handleLoadDemo()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
            >
              <Database className="h-4 w-4" />
              Charger des données test
            </button>

            <button
              type="button"
              onClick={() => void handleClearAll()}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                confirmClear
                  ? "border-rose-500 bg-rose-500 text-white"
                  : "border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
              }`}
            >
              <Trash2 className="h-4 w-4" />
              {confirmClear ? "Confirmer l'effacement total ?" : "Effacer toutes les données"}
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1E2638] bg-[#0B0E14] px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-sky-500/40 hover:text-sky-300"
            >
              <Download className="h-4 w-4" />
              Exporter sauvegarde (.json)
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1E2638] bg-[#0B0E14] px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-sky-500/40 hover:text-sky-300"
            >
              <Upload className="h-4 w-4" />
              Importer sauvegarde (.json)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportFile(e)}
              className="hidden"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
