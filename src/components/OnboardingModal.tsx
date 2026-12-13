"use client";

import React, { useState } from "react";
import { Check, Compass, LifeBuoy, Moon, Plus, Route, Sun, Sunrise, Wallet } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { Button, cx, inputClass, Modal, TextArea } from "./ui";
import { addDays } from "@/lib/date";
import type { Compass as CompassT } from "@/types/cockpit";

export const GUIDE_STORAGE_KEY = "cockpit_guide_v4_seen";

const HABIT_SUGGESTIONS = [
  "Couché avant minuit",
  "Sport ou 20 min de marche",
  "Pas d'alcool",
  "Parler à quelqu'un",
  "Un vrai repas maison",
  "Pas d'écran au lit",
];

export function OnboardingModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, updateSettings, todayKey } = useCockpit();
  const setCompass = (fn: (c: CompassT) => CompassT) => updateSettings((p) => ({ ...p, compass: fn(p.compass) }));
  const [step, setStep] = useState(0);
  const total = 5;

  const finish = () => {
    window.localStorage.setItem(GUIDE_STORAGE_KEY, "1");
    setStep(0);
    onClose();
  };

  const activeLabels = data.settings.habits.filter((h) => !h.archived).map((h) => h.label.toLowerCase());

  const toggleSuggestion = (label: string) => {
    updateSettings((p) => {
      const existing = p.habits.find((h) => h.label.toLowerCase() === label.toLowerCase());
      if (existing) {
        return { ...p, habits: p.habits.map((h) => (h.id === existing.id ? { ...h, archived: !h.archived } : h)) };
      }
      return { ...p, habits: [...p.habits, { id: `custom_${Date.now()}`, label }] };
    });
  };

  return (
    <Modal
      open={open}
      onClose={finish}
      size="md"
      closeOnBackdrop={false}
      title={["Bienvenue", "Ton cap", "D'où tu pars", "Tes habitudes", "Ta routine"][step]}
      subtitle={`Étape ${step + 1} sur ${total}`}
      footer={
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={cx("h-1.5 rounded-full transition-all", i === step ? "w-6 bg-ink" : "w-1.5 bg-white/20")} />
            ))}
          </div>
          <div className="flex gap-2">
            {step > 0 && (
              <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
                Retour
              </Button>
            )}
            {step < total - 1 ? (
              <Button variant="primary" onClick={() => setStep((s) => s + 1)}>
                Continuer
              </Button>
            ) : (
              <Button variant="good" onClick={finish}>
                C&apos;est parti
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="sm:min-h-[400px]">
      {step === 0 && (
        <div className="space-y-4 text-sm leading-relaxed">
          <p className="text-[15px] text-ink">
            Cet outil sert à une seule chose : <span className="font-semibold">t&apos;aider à te reconstruire, un jour à la fois.</span>
          </p>
          <p className="text-muted">
            Il répond à trois questions. Pas besoin de tout remplir, pas besoin d&apos;être parfait : reviens chaque jour, même 1 minute.
          </p>
          <div className="grid gap-2">
            <Tab icon={<Compass className="h-4 w-4" />} name="Où je vais ? · Mon cap" text="Ta mission datée, tes engagements chiffrés, ta lettre du dernier jour." />
            <Tab icon={<Sun className="h-4 w-4" />} name="Qu'est-ce que je fais aujourd'hui ?" text="Matin, journée, soir. Une priorité suffit." />
            <Tab icon={<Route className="h-4 w-4" />} name="D'où je viens ? · Mon parcours" text="Ton point de départ, le chemin parcouru, ta ligne de vie." />
            <Tab icon={<Wallet className="h-4 w-4" />} name="Finances" text="Ton épargne, qui alimente tes engagements." />
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm text-muted">Sur combien de temps tu te donnes pour changer les choses ?</p>
            <div className="flex flex-wrap gap-2">
              {[
                { d: 90, l: "3 mois" },
                { d: 180, l: "6 mois" },
                { d: 365, l: "1 an" },
              ].map((o) => {
                const on =
                  data.settings.compass.start_date === todayKey && data.settings.compass.end_date === addDays(todayKey, o.d);
                return (
                  <button
                    key={o.d}
                    type="button"
                    onClick={() => setCompass((c) => ({ ...c, start_date: todayKey, end_date: addDays(todayKey, o.d) }))}
                    className={cx(
                      "rounded-full border px-3.5 py-2 text-sm transition",
                      on ? "border-transparent bg-good/15 text-good" : "border-line text-muted hover:border-line-strong hover:text-ink"
                    )}
                  >
                    {o.l}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-sm text-muted">Pourquoi tu fais tout ça ? (affiché chaque jour)</p>
            <TextArea
              rows={3}
              value={data.settings.vision}
              onChange={(e) => updateSettings((p) => ({ ...p, vision: e.target.value }))}
              placeholder="Ex. : Me retrouver, mettre de l'argent de côté pour partir, et redevenir quelqu'un dont je suis fier."
              className="text-[15px]"
            />
          </div>
          <div>
            <p className="mb-1.5 text-sm text-muted">Au dernier jour, j&apos;ai réussi à…</p>
            <input
              value={data.settings.compass.outcomes[0] ?? ""}
              onChange={(e) =>
                setCompass((c) => ({ ...c, outcomes: [e.target.value, ...c.outcomes.slice(1)].filter((x, i) => i === 0 || x) }))
              }
              placeholder="Ton résultat le plus important (tu en ajouteras d'autres dans Mon cap)"
              className={inputClass}
            />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <p className="text-sm leading-relaxed text-muted">
            Écris honnêtement où tu en es aujourd&apos;hui. Personne d&apos;autre ne le lira. Dans quelques mois, tu le reliras et tu
            mesureras le chemin.
          </p>
          <TextArea
            rows={6}
            value={data.settings.compass.origin}
            onChange={(e) => setCompass((c) => ({ ...c, origin: e.target.value }))}
            placeholder="Ma situation, ce qui fait mal, ce que je veux laisser derrière moi…"
            className="text-[15px]"
          />
          <p className="text-[11px] text-faint">Tu le retrouveras dans Mon parcours.</p>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-muted">
            Choisis 2 à 4 habitudes simples qui te font du bien. Commence petit : mieux vaut 3 habitudes tenues que 8 abandonnées.
          </p>
          <div className="flex flex-wrap gap-2">
            {Array.from(new Set([...data.settings.habits.map((h) => h.label), ...HABIT_SUGGESTIONS])).map((label) => {
              const on = activeLabels.includes(label.toLowerCase());
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => toggleSuggestion(label)}
                  className={cx(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm transition",
                    on ? "border-transparent bg-good/15 text-good" : "border-line text-muted hover:border-line-strong hover:text-ink"
                  )}
                >
                  {on ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  {label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-faint">
            {activeLabels.length} habitude{activeLabels.length > 1 ? "s" : ""} active{activeLabels.length > 1 ? "s" : ""}. Tu
            peux en ajouter d&apos;autres dans Aujourd&apos;hui.
          </p>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-3 text-sm">
          <Ritual icon={<Sunrise className="h-4 w-4" />} when="Le matin · 1 min" text="Ton énergie, et LA chose que tu fais aujourd'hui." />
          <Ritual icon={<Sun className="h-4 w-4" />} when="Dans la journée" text="Tu coches ta priorité et tes habitudes." />
          <Ritual icon={<Moon className="h-4 w-4" />} when="Le soir · 2 min" text="Ton moral, et ce dont tu es fier. Même petit." />
          <Ritual
            icon={<LifeBuoy className="h-4 w-4" />}
            when="Quand ça ne va pas"
            text="Le bouton « Coup de mou » te remet tes repères sous les yeux. Rien ne se décide sous le coup de l'émotion."
          />
          <p className="pt-2 text-muted">
            Premier pas conseillé : ouvre <span className="text-ink">Mon cap</span> et ajoute 2 ou 3 engagements chiffrés
            (une épargne, un sport, un nombre de candidatures…).
          </p>
        </div>
      )}
      </div>
    </Modal>
  );
}

function Tab({ icon, name, text }: { icon: React.ReactNode; name: string; text: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line bg-canvas/40 p-3">
      <span className="mt-0.5 text-good">{icon}</span>
      <span>
        <span className="font-medium text-ink">{name}</span>
        <span className="block text-xs text-muted">{text}</span>
      </span>
    </div>
  );
}

function Ritual({ icon, when, text }: { icon: React.ReactNode; when: string; text: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-good">{icon}</span>
      <span>
        <span className="font-medium text-ink">{when}</span>
        <span className="block text-muted">{text}</span>
      </span>
    </div>
  );
}
