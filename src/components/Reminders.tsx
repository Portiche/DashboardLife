"use client";

import React, { useState } from "react";
import { BellRing, CalendarPlus, Check, Moon, Sunrise, X } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { buildRemindersIcs, DEFAULT_REMINDERS, downloadIcs } from "@/lib/reminders";
import { toast } from "./Toaster";
import { Button, cx, inputClass, Modal } from "./ui";

const DISMISS_KEY = "cockpit_reminders_nudge_dismissed";

/** Réglage des rappels + ajout au calendrier. */
export function RemindersCard({ onDone }: { onDone?: () => void }) {
  const { data, updateSettings } = useCockpit();
  const saved = data.settings.integrations.reminders;
  const [morningOn, setMorningOn] = useState(saved ? saved.morning !== null : true);
  const [eveningOn, setEveningOn] = useState(saved ? saved.evening !== null : true);
  const [morning, setMorning] = useState(saved?.morning ?? DEFAULT_REMINDERS.morning);
  const [evening, setEvening] = useState(saved?.evening ?? DEFAULT_REMINDERS.evening);

  const add = () => {
    const r = { morning: morningOn ? morning : null, evening: eveningOn ? evening : null };
    if (!r.morning && !r.evening) return;
    downloadIcs(buildRemindersIcs(window.location.origin, r));
    updateSettings((p) => ({
      ...p,
      integrations: { ...p.integrations, reminders: { ...r, added_at: new Date().toISOString() } },
    }));
    toast("Fichier prêt : valide l'ajout dans ton calendrier");
    onDone?.();
  };

  return (
    <div>
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-good/15 text-good">
          <BellRing className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Rappels du matin et du soir</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Une notification de ton calendrier, tous les jours, même app fermée. Touche le lien dedans : le questionnaire s&apos;ouvre
            directement.
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <TimeRow
          icon={<Sunrise className="h-4 w-4" />}
          label="Démarrer ma journée"
          on={morningOn}
          onToggle={() => setMorningOn((v) => !v)}
          value={morning}
          onChange={setMorning}
        />
        <TimeRow
          icon={<Moon className="h-4 w-4" />}
          label="Finir ma journée"
          on={eveningOn}
          onToggle={() => setEveningOn((v) => !v)}
          value={evening}
          onChange={setEvening}
        />
      </div>

      <Button variant="primary" className="mt-4 h-11 w-full" onClick={add} disabled={!morningOn && !eveningOn}>
        <CalendarPlus className="h-4 w-4" />
        {saved?.added_at ? "Ajouter à nouveau au calendrier" : "Ajouter à mon calendrier"}
      </Button>

      <ul className="mt-3 space-y-1 text-[11px] leading-relaxed text-faint">
        <li>
          <span className="text-muted">iPhone :</span> ouvre le site dans Safari, puis touche « Ajouter tout » sur l&apos;écran qui
          s&apos;affiche.
        </li>
        <li>
          <span className="text-muted">Android / Google Agenda :</span> ouvre le fichier téléchargé avec Agenda.
        </li>
        <li>Pour changer l&apos;heure plus tard : supprime l&apos;ancien rappel dans ton calendrier, puis ajoute le nouveau.</li>
      </ul>
      {saved?.added_at && (
        <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-good">
          <Check className="h-3 w-3" /> Ajouté le {new Date(saved.added_at).toLocaleDateString("fr-FR")}
          {saved.morning && ` · ${saved.morning}`}
          {saved.evening && ` · ${saved.evening}`}
        </p>
      )}
    </div>
  );
}

function TimeRow({
  icon,
  label,
  on,
  onToggle,
  value,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  on: boolean;
  onToggle: () => void;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className={cx("flex items-center gap-3 rounded-xl border px-3 py-2.5", on ? "border-line-strong" : "border-line opacity-60")}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={`${label} : ${on ? "activé" : "désactivé"}`}
        onClick={onToggle}
        className={cx("relative h-6 w-10 shrink-0 rounded-full transition", on ? "bg-good" : "bg-white/15")}
      >
        <span className={cx("absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all", on ? "left-[18px]" : "left-0.5")} />
      </button>
      <span className="text-muted">{icon}</span>
      <span className="min-w-0 flex-1 text-sm leading-tight">{label}</span>
      <input
        type="time"
        value={value}
        disabled={!on}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        style={{ width: 124 }}
        className={cx(inputClass, "h-9 shrink-0 px-2 text-center font-mono text-sm tabular-nums")}
      />
    </div>
  );
}

/** Petite invite sur l'accueil tant que les rappels ne sont pas en place. */
export function RemindersNudge() {
  const { data, hydrated } = useCockpit();
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  if (!hydrated || dismissed || data.settings.integrations.reminders?.added_at) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* indisponible */
    }
    setDismissed(true);
  };

  return (
    <>
      <div className="animate-fade-up flex items-center gap-3 rounded-2xl border border-good/25 bg-good/[0.06] px-4 py-3">
        <BellRing className="h-5 w-5 shrink-0 text-good" />
        <p className="flex-1 text-sm">
          <span className="font-medium">Ne rate plus ton matin ni ton soir.</span>{" "}
          <span className="text-muted">Un rappel par jour, dans ton calendrier.</span>
        </p>
        <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
          Activer
        </Button>
        <button type="button" onClick={dismiss} aria-label="Masquer" className="rounded-lg p-1 text-faint hover:text-ink">
          <X className="h-4 w-4" />
        </button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Mes rappels" size="sm">
        <RemindersCard onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
