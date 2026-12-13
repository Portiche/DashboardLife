"use client";

import React, { useMemo } from "react";
import { Footprints, Hourglass, Phone, Quote, ScrollText, Trophy, Utensils, Wind } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { formatShortDateFr } from "@/lib/date";
import { computeMissionProgress, daysSince } from "@/lib/compass";
import type { CockpitTab } from "@/types/cockpit";
import { Button, Modal } from "./ui";

export function SosModal({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: CockpitTab, anchor?: string) => void;
}) {
  const { data, todayKey } = useCockpit();
  const { vision, anchors, compass } = data.settings;
  const mission = computeMissionProgress(compass, todayKey);
  const since = compass.start_date ? daysSince(compass.start_date, todayKey) : 0;

  const wins = useMemo(
    () =>
      Object.values(data.daily_logs)
        .filter((l) => l.win?.trim())
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 4),
    [data.daily_logs]
  );

  const go = (tab: CockpitTab, anchor?: string) => {
    onClose();
    onNavigate(tab, anchor);
  };

  const empty = !vision && !compass.origin && anchors.rules.length === 0 && anchors.truths.length === 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Respire. Ça va passer."
      subtitle="Ce que tu ressens est réel, mais ce n'est pas le moment de tout décider."
      size="md"
      footer={
        <p className="text-[11px] leading-relaxed text-faint">
          Si tu as des idées noires, appelle le <span className="font-semibold text-ink">3114</span> (gratuit, 24 h/24) ou
          un proche, tout de suite.
        </p>
      }
    >
      <div className="space-y-6">
        {/* 1. Actions immédiates */}
        <section>
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-faint">Dans les 10 prochaines minutes</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <Action icon={<Wind className="h-4 w-4" />} text="Respire lentement : 4 s inspire, 6 s expire, 5 fois." />
            <Action icon={<Footprints className="h-4 w-4" />} text="Sors marcher 10 minutes, sans ton téléphone." />
            <Action icon={<Utensils className="h-4 w-4" />} text="Bois un verre d'eau, mange quelque chose." />
            <Action
              icon={<Phone className="h-4 w-4" />}
              text={
                anchors.people.length > 0
                  ? `Appelle ${anchors.people.slice(0, 2).join(" ou ")}, même pour parler de rien.`
                  : "Appelle quelqu'un, même pour parler de rien."
              }
            />
          </div>
        </section>

        {/* 2. Pourquoi + cap */}
        {(vision || compass.identity || mission) && (
          <section className="space-y-2 rounded-xl border border-good/25 bg-good/[0.05] p-4">
            {mission && (
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-good">
                {compass.mission_title} · jour {mission.day} sur {mission.total}
              </p>
            )}
            {vision && (
              <p className="flex gap-2 text-[15px] font-medium leading-snug">
                <Quote className="mt-0.5 h-4 w-4 shrink-0 text-good" />
                {vision}
              </p>
            )}
            {compass.identity && (
              <p className="text-sm text-muted">
                Je suis quelqu&apos;un {compass.identity.replace(/^(je suis )?quelqu'un\s*/i, "")}
              </p>
            )}
          </section>
        )}

        {/* 2b. D'où je viens */}
        {compass.origin && (
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-faint">
              D&apos;où tu viens{since > 0 ? ` · il y a ${since} jours` : ""}
            </h3>
            <p className="line-clamp-4 whitespace-pre-line border-l-2 border-focus/60 pl-3 text-sm leading-relaxed text-muted">
              {compass.origin}
            </p>
            <p className="mt-1.5 text-[11px] text-faint">Regarde le chemin déjà fait. Une mauvaise journée n&apos;efface pas ça.</p>
          </section>
        )}

        {/* 3. Règles & vérités */}
        {anchors.rules.length > 0 && (
          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-faint">
              <ScrollText className="h-3.5 w-3.5" /> Tes règles
            </h3>
            <ul className="space-y-1.5">
              {anchors.rules.map((r, i) => (
                <li key={i} className="flex gap-2 text-sm">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-good" />
                  {r}
                </li>
              ))}
            </ul>
          </section>
        )}
        {anchors.truths.length > 0 && (
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-faint">Ce que tu sais de toi</h3>
            <ul className="space-y-1.5">
              {anchors.truths.map((r, i) => (
                <li key={i} className="flex gap-2 text-sm text-muted">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-info" />
                  {r}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 4. Victoires */}
        {wins.length > 0 && (
          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-faint">
              <Trophy className="h-3.5 w-3.5" /> Ce que tu as déjà réussi
            </h3>
            <ul className="space-y-1.5">
              {wins.map((l) => (
                <li key={l.date} className="flex items-baseline justify-between gap-3 text-sm">
                  <span>{l.win}</span>
                  <span className="shrink-0 text-[11px] text-faint">{formatShortDateFr(l.date)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {empty && (
          <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
            Cette page devient vraiment utile quand tu y as écrit tes repères : ton pourquoi, tes règles, ce que tu sais de
            toi. Fais-le un jour où tu as la tête claire.
          </p>
        )}

        {/* 5. Envie de tout changer */}
        <section className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row">
          <Button variant="secondary" className="flex-1" onClick={() => go("plan", "sas")}>
            <Hourglass className="h-4 w-4" /> Mettre une envie au frigo 48 h
          </Button>
          <Button variant="ghost" onClick={() => go("plan", "reperes")}>
            Modifier mes repères
          </Button>
        </section>
      </div>
    </Modal>
  );
}

function Action({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line bg-canvas/40 p-3 text-sm">
      <span className="mt-0.5 text-good">{icon}</span>
      <span>{text}</span>
    </div>
  );
}
