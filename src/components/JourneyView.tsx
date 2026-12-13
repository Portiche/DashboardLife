"use client";

import React, { useMemo, useState } from "react";
import { Footprints, Mountain, Plus, Route, X } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { computeCommitmentPace, computeDistance, currentSavings, daysSince, formatValue, JOURNEY_KINDS } from "@/lib/compass";
import { formatCurrencyEUR, formatFullDateFr, formatShortDateFr } from "@/lib/date";
import type { JourneyEvent, JourneyKind } from "@/types/cockpit";
import { Badge, Button, Card, cx, Field, IconButton, inputClass, Stat, TextArea } from "./ui";
import { useCompass } from "./CompassCards";

const DOT: Record<string, string> = {
  good: "bg-good",
  info: "bg-info",
  warn: "bg-warn",
  bad: "bg-bad",
  focus: "bg-focus",
};

/** En-tête de l'onglet Parcours : d'où je viens, le chemin parcouru, ma ligne de vie. */
export function JourneyView() {
  return (
    <div className="space-y-5">
      <OriginCard />
      <DistanceCard />
      <TimelineCard />
    </div>
  );
}

/* ============================================================ Origine */

function OriginCard() {
  const { compass, setCompass, todayKey } = useCompass();
  const [editing, setEditing] = useState(!compass.origin);
  const from = compass.start_date;
  const days = from ? Math.max(0, daysSince(from, todayKey)) : null;

  return (
    <section className="animate-fade-up overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-surface-2 via-surface to-surface">
      <div className="flex flex-wrap items-start justify-between gap-4 px-5 pt-5 sm:px-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-faint">D&apos;où je viens</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">Ne pas oublier le point de départ.</h2>
          {from && <p className="mt-1 text-xs text-muted">Écrit au début de la mission, le {formatFullDateFr(from)}.</p>}
        </div>
        {days !== null && (
          <div className="text-right">
            <p className="font-mono text-4xl font-semibold tabular-nums tracking-tight">{days}</p>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-faint">jours parcourus</p>
          </div>
        )}
      </div>
      <div className="px-5 pb-5 pt-4 sm:px-6">
        {editing ? (
          <div className="space-y-2">
            <TextArea
              rows={6}
              autoFocus={!compass.origin}
              value={compass.origin}
              onChange={(e) => setCompass((c) => ({ ...c, origin: e.target.value }))}
              placeholder="Décris honnêtement où tu en es : ta situation, ce qui fait mal, ce que tu veux laisser derrière toi. Dans quelques mois, tu le reliras et tu verras le chemin."
              className="text-[15px] leading-relaxed"
            />
            {compass.origin && (
              <div className="flex justify-end">
                <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>
                  Enregistrer
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div>
            <blockquote className="whitespace-pre-line border-l-2 border-focus/60 pl-4 text-[15px] leading-relaxed text-ink/90">
              {compass.origin}
            </blockquote>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-3 text-[11px] text-faint underline-offset-4 hover:text-muted hover:underline"
            >
              Modifier
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

/* ========================================================= Distance */

function DistanceCard() {
  const { data, todayKey } = useCockpit();
  const d = useMemo(() => computeDistance(data, todayKey), [data, todayKey]);
  const savings = useMemo(() => currentSavings(data), [data]);
  const commitments = data.settings.compass.commitments.filter((c) => !c.archived);
  const savingsDelta = d.savingsNow - d.savingsThen;

  return (
    <Card
      icon={<Footprints className="h-4 w-4" />}
      title="Le chemin parcouru"
      subtitle={d.from ? `Depuis le ${formatShortDateFr(d.from)}. Les jours difficiles comptent aussi.` : "Commence à remplir tes journées : le chemin s'affichera ici."}
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Jours suivis" value={d.daysTracked} hint={d.days ? `sur ${d.days} jours` : undefined} />
        <Stat label="Victoires notées" value={d.wins} tone={d.wins > 0 ? "good" : "neutral"} />
        <Stat label="Habitudes tenues" value={d.habitsDone} hint={`${d.stepsDone} action(s) du plan faites`} />
        <Stat
          label="Épargne"
          value={`${savingsDelta >= 0 ? "+" : "−"}${formatCurrencyEUR(Math.abs(savingsDelta))}`}
          tone={savingsDelta >= 0 ? "good" : "warn"}
          hint={`${formatCurrencyEUR(d.savingsThen)} → ${formatCurrencyEUR(d.savingsNow)}`}
        />
      </div>

      {commitments.length > 0 && (
        <div className="mt-5 space-y-2">
          <p className="text-xs font-medium text-muted">Au départ → aujourd&apos;hui</p>
          {commitments.map((c) => {
            const pace = computeCommitmentPace(c, todayKey, savings);
            return (
              <div key={c.id} className="flex items-center gap-3 rounded-xl border border-line bg-canvas/40 px-3.5 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate">{c.label}</span>
                <span className="font-mono text-xs tabular-nums text-faint">{formatValue(c.start_value, c.unit)}</span>
                <span className="text-faint">→</span>
                <span className="font-mono text-xs font-semibold tabular-nums">{formatValue(pace.current, c.unit)}</span>
                <span className="hidden font-mono text-[11px] tabular-nums text-muted sm:inline">({Math.round(pace.pct)} %)</span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

/* ========================================================= Timeline */

const KIND_ORDER: JourneyKind[] = ["victoire", "declic", "decision", "epreuve", "depart"];

function TimelineCard() {
  const { compass, setCompass, todayKey } = useCompass();
  const [adding, setAdding] = useState(false);

  const events = useMemo(() => {
    const list: Array<JourneyEvent & { auto?: boolean }> = [...compass.journey];
    if (compass.start_date && !list.some((e) => e.kind === "depart")) {
      list.push({
        id: "auto-start",
        date: compass.start_date,
        kind: "depart",
        title: `Début de « ${compass.mission_title} »`,
        note: "",
        auto: true,
      });
    }
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [compass.journey, compass.start_date, compass.mission_title]);

  const remove = (id: string) => setCompass((c) => ({ ...c, journey: c.journey.filter((e) => e.id !== id) }));

  return (
    <Card
      icon={<Route className="h-4 w-4" />}
      title="Ma ligne de vie"
      subtitle="Les moments qui comptent : les épreuves, les déclics, les décisions, les victoires. Pour te souvenir de tout ce que tu as déjà traversé."
      action={
        <Button size="sm" variant="ghost" onClick={() => setAdding((v) => !v)}>
          <Plus className="h-3.5 w-3.5" /> Moment
        </Button>
      }
    >
      {adding && (
        <AddEvent
          todayKey={todayKey}
          onCancel={() => setAdding(false)}
          onAdd={(e) => {
            setCompass((c) => ({ ...c, journey: [...c.journey, e] }));
            setAdding(false);
          }}
        />
      )}

      {events.length === 0 && !adding ? (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted transition hover:border-line-strong hover:text-ink"
        >
          <Mountain className="h-5 w-5" />
          Ajoute le premier moment : celui où tu as décidé que ça devait changer.
        </button>
      ) : (
        <ol className="relative mt-1">
          <li className="relative flex gap-4 pb-5">
            <span className="absolute left-[7px] top-4 bottom-0 w-px bg-line" aria-hidden />
            <span className="relative z-10 mt-1 h-4 w-4 shrink-0 rounded-full border-2 border-ink bg-canvas" />
            <div>
              <p className="text-sm font-semibold">Aujourd&apos;hui</p>
              <p className="text-[11px] text-faint">Tu es encore là. Tu continues.</p>
            </div>
          </li>
          {events.map((e, i) => {
            const k = JOURNEY_KINDS[e.kind];
            return (
              <li key={e.id} className="group relative flex gap-4 pb-5 last:pb-0">
                {i < events.length - 1 && <span className="absolute left-[7px] top-4 bottom-0 w-px bg-line" aria-hidden />}
                <span className={cx("relative z-10 mt-1 h-4 w-4 shrink-0 rounded-full ring-4 ring-surface", DOT[k.tone])} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">{e.title}</span>
                    <Badge tone={k.tone}>{k.label}</Badge>
                  </div>
                  <p className="text-[11px] tabular-nums text-faint">{formatFullDateFr(e.date)}</p>
                  {e.note && <p className="mt-1 text-sm leading-relaxed text-muted">{e.note}</p>}
                </div>
                {!("auto" in e && e.auto) && (
                  <IconButton
                    label="Retirer ce moment"
                    className="h-7 w-7 opacity-100 hover:text-bad sm:opacity-0 sm:group-hover:opacity-100"
                    onClick={() => remove(e.id)}
                  >
                    <X className="h-3.5 w-3.5" />
                  </IconButton>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

function AddEvent({
  todayKey,
  onAdd,
  onCancel,
}: {
  todayKey: string;
  onAdd: (e: JourneyEvent) => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState({ date: todayKey, kind: "victoire" as JourneyKind, title: "", note: "" });
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!f.title.trim()) return;
        onAdd({ id: `j_${Date.now()}`, ...f, title: f.title.trim(), note: f.note.trim() });
      }}
      className="mb-5 space-y-3 rounded-xl border border-line bg-canvas/40 p-4"
    >
      <div className="flex flex-wrap gap-1.5">
        {KIND_ORDER.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setF((x) => ({ ...x, kind: k }))}
            className={cx(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition",
              f.kind === k ? "border-transparent bg-white/[0.1] text-ink" : "border-line text-muted hover:text-ink"
            )}
          >
            <span className={cx("h-2 w-2 rounded-full", DOT[JOURNEY_KINDS[k].tone])} />
            {JOURNEY_KINDS[k].label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <Field label="Ce qui s'est passé">
          <input
            autoFocus
            value={f.title}
            onChange={(e) => setF((x) => ({ ...x, title: e.target.value }))}
            placeholder="Ex. : J'ai signé mon contrat"
            className={inputClass}
          />
        </Field>
        <Field label="Quand">
          <input type="date" value={f.date} onChange={(e) => setF((x) => ({ ...x, date: e.target.value || todayKey }))} className={inputClass} />
        </Field>
      </div>
      <Field label="Ce que j'en retiens" hint="optionnel">
        <TextArea rows={2} value={f.note} onChange={(e) => setF((x) => ({ ...x, note: e.target.value }))} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={!f.title.trim()}>
          Ajouter à ma ligne de vie
        </Button>
      </div>
    </form>
  );
}
