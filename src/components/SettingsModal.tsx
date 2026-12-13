"use client";

import React, { useRef, useState } from "react";
import { Archive, ArchiveRestore, Check, Database, Download, Plus, Trash2, Upload } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { ConnectionsPanel } from "./ConnectionsPanel";
import { Button, cx, Field, IconButton, inputClass, Modal, Segmented, TextArea } from "./ui";

export type Section = "general" | "habits" | "finance" | "connections" | "data";

export function SettingsModal({
  open,
  onClose,
  onOpenGuide,
  onOpenBankImport,
  initialSection = "general",
}: {
  open: boolean;
  onClose: () => void;
  onOpenGuide: () => void;
  onOpenBankImport: () => void;
  initialSection?: Section;
}) {
  const { data, updateSettings, loadDemoData, clearAllData, exportJson, importJson } = useCockpit();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [section, setSection] = useState<Section>(initialSection);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [newHabit, setNewHabit] = useState("");

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const exportFile = () => {
    const blob = new Blob([exportJson()], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cockpit-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash("Sauvegarde téléchargée.");
  };

  const importFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importJson(await file.text());
      flash("Données importées.");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Erreur lors de l'import.");
    } finally {
      e.target.value = "";
    }
  };

  const habits = data.settings.habits;

  return (
    <Modal open={open} onClose={onClose} title="Paramètres" subtitle="Tout est sauvegardé automatiquement." size="lg">
      <Segmented
        className="mb-5 w-full"
        value={section}
        onChange={setSection}
        options={[
          { value: "general", label: "Général" },
          { value: "habits", label: "Habitudes" },
          { value: "finance", label: "Finances" },
          { value: "connections", label: "Connexions" },
          { value: "data", label: "Données" },
        ]}
      />

      {feedback && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-good/30 bg-good/10 px-3 py-2 text-xs text-good">
          <Check className="h-3.5 w-3.5" />
          {feedback}
        </div>
      )}

      {section === "general" && (
        <div className="space-y-5">
          <Field label="Mon pourquoi" hint="affiché chaque jour en haut de l'écran">
            <TextArea
              rows={3}
              value={data.settings.vision}
              onChange={(e) => updateSettings((p) => ({ ...p, vision: e.target.value }))}
              placeholder="Ex. : Devenir libre financièrement d'ici 2028 pour vivre où je veux, avec un corps en forme et un esprit clair."
            />
          </Field>
          <Field label="Durée par défaut d'une session focus">
            <Segmented
              value={String(data.settings.timer_default_minutes)}
              onChange={(v) => updateSettings((p) => ({ ...p, timer_default_minutes: Number(v) }))}
              options={[25, 45, 60, 90].map((m) => ({ value: String(m), label: `${m} min` }))}
            />
          </Field>
          <p className="text-xs text-muted">Ta mission, tes engagements, tes étapes et tes repères se gèrent dans l&apos;onglet Mon cap.</p>
          <Button size="sm" variant="secondary" onClick={onOpenGuide}>
            Revoir le guide de démarrage
          </Button>
        </div>
      )}

      {section === "habits" && (
        <div className="space-y-2">
          <p className="mb-3 text-xs text-muted">
            Archiver une habitude la retire du quotidien sans effacer son historique.
          </p>
          {habits.map((h) => (
            <div
              key={h.id}
              className={cx("flex items-center gap-2 rounded-xl border border-line bg-canvas/40 px-2 py-1.5", h.archived && "opacity-50")}
            >
              <input
                value={h.label}
                onChange={(e) =>
                  updateSettings((p) => ({
                    ...p,
                    habits: p.habits.map((x) => (x.id === h.id ? { ...x, label: e.target.value } : x)),
                  }))
                }
                className="min-w-0 flex-1 bg-transparent px-1.5 py-1 text-sm outline-none"
              />
              <IconButton
                label={h.archived ? "Réactiver" : "Archiver"}
                className="h-8 w-8"
                onClick={() =>
                  updateSettings((p) => ({
                    ...p,
                    habits: p.habits.map((x) => (x.id === h.id ? { ...x, archived: !x.archived } : x)),
                  }))
                }
              >
                {h.archived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
              </IconButton>
              <IconButton
                label="Supprimer"
                className="h-8 w-8 hover:text-bad"
                onClick={() => updateSettings((p) => ({ ...p, habits: p.habits.filter((x) => x.id !== h.id) }))}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </IconButton>
            </div>
          ))}
          <form
            className="flex gap-2 pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              const l = newHabit.trim();
              if (!l) return;
              updateSettings((p) => ({ ...p, habits: [...p.habits, { id: `custom_${Date.now()}`, label: l }] }));
              setNewHabit("");
            }}
          >
            <input value={newHabit} onChange={(e) => setNewHabit(e.target.value)} placeholder="Nouvelle habitude" className={inputClass} />
            <Button type="submit" variant="primary">
              <Plus className="h-4 w-4" />
            </Button>
          </form>
        </div>
      )}

      {section === "finance" && (
        <div className="space-y-5">
          <Field label="Solde de départ (€)" hint="ton épargne avant de commencer le suivi">
            <input
              type="number"
              value={data.settings.finance_initial_balance}
              onChange={(e) => {
                const v = Number(e.target.value);
                updateSettings((p) => ({ ...p, finance_initial_balance: Number.isNaN(v) ? 0 : v }));
              }}
              className={cx(inputClass, "font-mono")}
            />
          </Field>
          <div>
            <p className="mb-2 text-xs font-medium text-muted">Paliers d&apos;épargne</p>
            <div className="space-y-2">
              {data.settings.finance_milestones.map((m) => (
                <div key={m.id} className="flex items-center gap-2">
                  <input
                    value={m.label}
                    onChange={(e) =>
                      updateSettings((p) => ({
                        ...p,
                        finance_milestones: p.finance_milestones.map((x) => (x.id === m.id ? { ...x, label: e.target.value } : x)),
                      }))
                    }
                    className={inputClass}
                  />
                  <input
                    type="number"
                    min={1}
                    step={100}
                    value={m.target}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      updateSettings((p) => ({
                        ...p,
                        finance_milestones: p.finance_milestones.map((x) =>
                          x.id === m.id ? { ...x, target: Number.isNaN(v) ? 0 : v } : x
                        ),
                      }));
                    }}
                    className={cx(inputClass, "w-32 shrink-0 font-mono")}
                  />
                  <IconButton
                    label="Supprimer le palier"
                    className="hover:text-bad"
                    disabled={data.settings.finance_milestones.length <= 1}
                    onClick={() =>
                      updateSettings((p) => ({ ...p, finance_milestones: p.finance_milestones.filter((x) => x.id !== m.id) }))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </IconButton>
                </div>
              ))}
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  updateSettings((p) => {
                    const max = Math.max(0, ...p.finance_milestones.map((x) => x.target));
                    return {
                      ...p,
                      finance_milestones: [
                        ...p.finance_milestones,
                        { id: `m_${Date.now()}`, label: `Palier ${p.finance_milestones.length + 1}`, target: max ? max * 2 : 1000 },
                      ],
                    };
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" /> Ajouter un palier
              </Button>
            </div>
          </div>
        </div>
      )}

      {section === "connections" && <ConnectionsPanel onOpenBankImport={onOpenBankImport} />}

      {section === "data" && (
        <div className="space-y-5">
          <div className="grid gap-2 sm:grid-cols-2">
            <Button onClick={exportFile}>
              <Download className="h-4 w-4" /> Exporter (.json)
            </Button>
            <Button onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" /> Importer (.json)
            </Button>
            <input ref={fileRef} type="file" accept="application/json,.json" onChange={(e) => void importFile(e)} className="hidden" />
          </div>

          <div className="rounded-xl border border-line p-4">
            <p className="text-sm font-medium">Données de démonstration</p>
            <p className="mt-1 text-xs text-muted">
              90 jours d&apos;historique fictif pour explorer l&apos;app. Remplace tes données actuelles.
            </p>
            <Button
              size="sm"
              className="mt-3"
              variant={confirmDemo ? "danger" : "secondary"}
              onClick={async () => {
                if (!confirmDemo) return setConfirmDemo(true);
                await loadDemoData();
                setConfirmDemo(false);
                flash("Données de démo chargées.");
              }}
            >
              <Database className="h-3.5 w-3.5" />
              {confirmDemo ? "Confirmer : remplacer mes données" : "Charger la démo"}
            </Button>
          </div>

          <div className="rounded-xl border border-bad/25 p-4">
            <p className="text-sm font-medium text-bad">Zone dangereuse</p>
            <p className="mt-1 text-xs text-muted">Efface toutes tes données, ici et dans le cloud. Exporte d&apos;abord.</p>
            <Button
              size="sm"
              className="mt-3"
              variant="danger"
              onClick={async () => {
                if (!confirmClear) return setConfirmClear(true);
                await clearAllData();
                setConfirmClear(false);
                flash("Toutes les données ont été effacées.");
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {confirmClear ? "Confirmer l'effacement total" : "Tout effacer"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
