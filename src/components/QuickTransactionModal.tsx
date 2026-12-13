"use client";

import React, { useState } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import type { TransactionType } from "@/types/cockpit";
import { Button, cx, Field, inputClass, Modal } from "./ui";

export const INCOME_CATEGORIES = ["Salaire", "Mission", "Freelance", "Vente", "Autre"];
export const EXPENSE_CATEGORIES = ["Loyer", "Courses", "Transport", "Loisirs", "Factures", "Santé", "Abonnements", "Autre"];

export function QuickTransactionModal({
  open,
  onClose,
  initialType = "expense",
}: {
  open: boolean;
  onClose: () => void;
  initialType?: TransactionType;
}) {
  const { todayKey, addTransaction } = useCockpit();
  const [txType, setTxType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(initialType === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[1]);
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");

  const categories = txType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const numeric = Number(amount.replace(",", "."));
  const valid = amount !== "" && !Number.isNaN(numeric) && numeric > 0;

  const switchType = (t: TransactionType) => {
    setTxType(t);
    setCategory(t === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[1]);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    addTransaction({ type: txType, amount: numeric, category, date: date || todayKey, note: note.trim() });
    setAmount("");
    setNote("");
    setDate("");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouveau mouvement"
      size="sm"
      footer={
        <Button type="submit" form="quick-tx" variant={txType === "income" ? "good" : "primary"} size="lg" className="w-full" disabled={!valid}>
          Enregistrer {txType === "income" ? "l'entrée" : "la dépense"}
        </Button>
      }
    >
      <form id="quick-tx" onSubmit={submit} className="space-y-5">
        <div className="grid grid-cols-2 gap-2">
          {(["expense", "income"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => switchType(t)}
              className={cx(
                "flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-medium transition",
                txType === t
                  ? t === "income"
                    ? "border-good/50 bg-good/10 text-good"
                    : "border-bad/50 bg-bad/10 text-bad"
                  : "border-line text-muted hover:text-ink"
              )}
            >
              {t === "income" ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
              {t === "income" ? "Entrée" : "Dépense"}
            </button>
          ))}
        </div>

        <div className="relative">
          <input
            autoFocus
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
            placeholder="0"
            aria-label="Montant"
            className="w-full bg-transparent text-center font-mono text-5xl font-semibold tabular-nums tracking-tight text-ink outline-none placeholder:text-faint"
          />
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-2xl text-faint">€</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={cx(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition",
                category === c ? "border-transparent bg-ink text-canvas" : "border-line text-muted hover:border-line-strong hover:text-ink"
              )}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Field label="Note" hint="optionnel">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. : Courses de la semaine" className={inputClass} />
          </Field>
          <Field label="Date">
            <input type="date" value={date || todayKey} onChange={(e) => setDate(e.target.value)} className={cx(inputClass, "font-mono text-xs")} />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
