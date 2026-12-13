"use client";

import React, { useMemo, useRef, useState } from "react";
import { FileUp, Landmark } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { parseBankStatement, type ParsedTx } from "@/lib/bankImport";
import { formatCurrencyEUR, formatShortDateFr } from "@/lib/date";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "./QuickTransactionModal";
import { toast } from "./Toaster";
import { Badge, Button, cx, Modal } from "./ui";

export function BankImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, addTransactions, deleteTransaction } = useCockpit();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [rows, setRows] = useState<ParsedTx[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");

  const reset = () => {
    setRows(null);
    setSelected(new Set());
    setError(null);
    setFileName("");
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setFileName(file.name);
    try {
      const buf = await file.arrayBuffer();
      // Les banques françaises exportent souvent en Windows-1252 : on tente l'UTF-8, sinon latin1.
      let text = new TextDecoder("utf-8", { fatal: false }).decode(buf);
      if (text.includes("�")) text = new TextDecoder("windows-1252").decode(buf);
      const parsed = parseBankStatement(text, data.transactions);
      if (parsed.length === 0) {
        setError("Aucune opération reconnue. Exporte ton relevé au format CSV ou OFX depuis ton espace bancaire.");
        setRows(null);
        return;
      }
      setError(null);
      setRows(parsed);
      setSelected(new Set(parsed.filter((r) => !r.duplicate).map((r) => r.key)));
    } catch {
      setError("Impossible de lire ce fichier.");
    }
  };

  const setCategory = (key: string, category: string) =>
    setRows((list) => list?.map((r) => (r.key === key ? { ...r, category } : r)) ?? null);

  const totals = useMemo(() => {
    const sel = (rows ?? []).filter((r) => selected.has(r.key));
    return {
      count: sel.length,
      income: sel.filter((r) => r.type === "income").reduce((n, r) => n + r.amount, 0),
      expense: sel.filter((r) => r.type === "expense").reduce((n, r) => n + r.amount, 0),
    };
  }, [rows, selected]);

  const doImport = () => {
    const sel = (rows ?? []).filter((r) => selected.has(r.key));
    if (sel.length === 0) return;
    const ids = addTransactions(
      sel.map((r) => ({ date: r.date, type: r.type, amount: r.amount, category: r.category, note: r.label }))
    );
    toast(`${ids.length} opération(s) importée(s)`, { undo: () => ids.forEach((id) => deleteTransaction(id)) });
    reset();
    onClose();
  };

  const close = () => {
    reset();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      title="Importer un relevé bancaire"
      subtitle="CSV ou OFX, depuis l'espace client de ta banque. Tout reste chez toi : le fichier est lu dans ton navigateur."
      footer={
        rows && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs tabular-nums text-muted">
              {totals.count} sélectionnée(s) · <span className="text-good">+{formatCurrencyEUR(totals.income)}</span> ·{" "}
              <span className="text-bad">−{formatCurrencyEUR(totals.expense)}</span>
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={reset}>
                Autre fichier
              </Button>
              <Button variant="primary" onClick={doImport} disabled={totals.count === 0}>
                Importer {totals.count}
              </Button>
            </div>
          </div>
        )
      }
    >
      <input ref={fileRef} type="file" accept=".csv,.ofx,.qfx,.txt,text/csv" className="hidden" onChange={onFile} />

      {!rows ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center transition hover:border-faint hover:bg-white/[0.02]"
          >
            <FileUp className="h-6 w-6 text-muted" />
            <span className="text-sm font-medium">Choisir un fichier CSV ou OFX</span>
            <span className="text-xs text-muted">{fileName || "Les doublons déjà saisis sont détectés et décochés."}</span>
          </button>
          {error && <p className="rounded-xl border border-bad/30 bg-bad/[0.06] px-4 py-3 text-sm text-bad">{error}</p>}
          <div className="rounded-xl border border-line bg-canvas/40 p-4 text-xs leading-relaxed text-muted">
            <p className="mb-1.5 flex items-center gap-2 font-medium text-ink">
              <Landmark className="h-3.5 w-3.5" /> Où trouver ton relevé ?
            </p>
            Dans l&apos;app ou le site de ta banque : <span className="text-ink">Comptes → Historique → Exporter / Télécharger</span>,
            format <span className="text-ink">CSV</span> (Excel) ou <span className="text-ink">OFX</span> (Money). Ça marche avec
            Crédit Agricole, BNP, Société Générale, LCL, Caisse d&apos;Épargne, Banque Populaire, Crédit Mutuel, La Banque
            Postale, Boursorama, Fortuneo, Revolut, N26… Fais-le une fois par semaine pendant ton bilan.
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="mb-2 flex items-center justify-between text-xs text-muted">
            <span>{rows.length} opérations trouvées</span>
            <span className="flex gap-3">
              <button type="button" className="hover:text-ink" onClick={() => setSelected(new Set(rows.map((r) => r.key)))}>
                Tout cocher
              </button>
              <button type="button" className="hover:text-ink" onClick={() => setSelected(new Set())}>
                Tout décocher
              </button>
            </span>
          </div>
          <div className="max-h-[52vh] space-y-1.5 overflow-y-auto pr-1">
            {rows.map((r) => {
              const on = selected.has(r.key);
              const cats = r.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
              return (
                <div
                  key={r.key}
                  className={cx(
                    "flex items-center gap-3 rounded-xl border px-3 py-2 text-sm transition",
                    on ? "border-line bg-canvas/40" : "border-transparent opacity-50"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      setSelected((s) => {
                        const n = new Set(s);
                        if (n.has(r.key)) n.delete(r.key);
                        else n.add(r.key);
                        return n;
                      })
                    }
                    className="h-4 w-4 shrink-0 accent-[var(--color-good)]"
                    aria-label={`Importer ${r.label}`}
                  />
                  <span className="w-12 shrink-0 text-[11px] tabular-nums text-faint">{formatShortDateFr(r.date)}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {r.label || "—"}
                    {r.duplicate && (
                      <Badge tone="warn" className="ml-2">
                        déjà saisi ?
                      </Badge>
                    )}
                  </span>
                  <select
                    value={r.category}
                    onChange={(e) => setCategory(r.key, e.target.value)}
                    className="hidden h-8 rounded-lg border border-line bg-canvas px-2 text-xs text-muted sm:block"
                  >
                    {[...new Set([...cats, r.category])].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <span
                    className={cx(
                      "w-24 shrink-0 text-right font-mono text-xs tabular-nums",
                      r.type === "income" ? "text-good" : "text-ink"
                    )}
                  >
                    {r.type === "income" ? "+" : "−"}
                    {formatCurrencyEUR(r.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
}
