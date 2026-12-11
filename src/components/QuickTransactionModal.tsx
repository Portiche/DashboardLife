"use client";

import React, { useState } from "react";
import { ArrowDownRight, ArrowUpRight, Plus, X } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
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

export function QuickTransactionModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { todayKey, addTransaction } = useCockpit();
  const [txType, setTxType] = useState<TransactionType>("income");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Mission");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");

  if (!open) return null;

  const effectiveDate = date || todayKey;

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
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-2xl border border-white/[0.08] bg-[#121722] p-6 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Nouveau mouvement
            </h2>
            <p className="text-xs text-[#8B9BB4]">
              Mise à jour instantanée du solde & des paliers
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#8B9BB4] transition hover:bg-white/[0.06] hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-white/[0.03] p-1">
            <button
              type="button"
              onClick={() => handleTypeSwitch("income")}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition ${
                txType === "income"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "text-[#8B9BB4] hover:text-slate-200"
              }`}
            >
              <ArrowUpRight className="h-4 w-4" />
              Entrée
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch("expense")}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition ${
                txType === "expense"
                  ? "bg-rose-500/20 text-rose-300"
                  : "text-[#8B9BB4] hover:text-slate-200"
              }`}
            >
              <ArrowDownRight className="h-4 w-4" />
              Sortie
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs text-[#8B9BB4]">
                Montant (€)
              </label>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                autoFocus
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="250"
                className="w-full rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3.5 py-2.5 font-mono text-sm tabular-nums text-slate-100 placeholder-[#8B9BB4]/50 outline-none focus:border-emerald-500/60"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-[#8B9BB4]">
                Catégorie
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-emerald-500/60"
              >
                {(txType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs text-[#8B9BB4]">Date</label>
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3 py-2 text-xs text-slate-200 outline-none focus:border-emerald-500/60"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#8B9BB4]">
                Note (optionnel)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ex: Facture client..."
                className="w-full rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 placeholder-[#8B9BB4]/50 outline-none focus:border-emerald-500/60"
              />
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-[#0B0E14] transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Enregistrer le mouvement
          </button>
        </form>
      </div>
    </div>
  );
}
