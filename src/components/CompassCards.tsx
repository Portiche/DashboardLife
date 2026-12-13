"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarRange,
  Check,
  Flag,
  Mail,
  PenLine,
  Plus,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import {
  computeCommitmentPace,
  computeMissionProgress,
  commitmentCtx,
  formatValue,
  PACE_LABEL,
  PACE_TONE,
  type ValueCtx,
} from "@/lib/compass";
import { addDays, formatShortDateFr } from "@/lib/date";
import type { Commitment, Compass } from "@/types/cockpit";
import {
  Badge,
  Button,
  Card,
  cx,
  Field,
  IconButton,
  inputClass,
  Modal,
  ProgressBar,
  Segmented,
  TextArea,
} from "./ui";

/* ====================================================== Hook partagé */

export function useCompass() {
  const { data, updateSettings, todayKey } = useCockpit();
  const compass = data.settings.compass;
  const setCompass = (fn: (c: Compass) => Compass) => updateSettings((p) => ({ ...p, compass: fn(p.compass) }));
  return { compass, setCompass, todayKey, data };
}

/* ============================================================ Mission */

const DURATIONS = [
  { value: "90", label: "3 mois" },
  { value: "180", label: "6 mois" },
  { value: "365", label: "1 an" },
];

export function MissionCard() {
  const { compass, setCompass, todayKey, data } = useCompass();
  const { updateSettings } = useCockpit();
  const mission = computeMissionProgress(compass, todayKey);
  const [editDates, setEditDates] = useState(false);

  const startMission = (days: number) =>
    setCompass((c) => ({ ...c, start_date: todayKey, end_date: addDays(todayKey, days) }));

  return (
    <section className="animate-fade-up overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-surface-2 via-surface to-surface">
      {/* Bandeau mission */}
      <div className="border-b border-line px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-faint">Ma mission</p>
            <input
              value={compass.mission_title}
              onChange={(e) => setCompass((c) => ({ ...c, mission_title: e.target.value }))}
              className="mt-1 w-full bg-transparent text-2xl font-semibold tracking-tight text-ink outline-none sm:text-3xl"
              aria-label="Nom de la mission"
            />
            {mission && (
              <button
                type="button"
                onClick={() => setEditDates((v) => !v)}
                className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink"
              >
                <CalendarRange className="h-3.5 w-3.5" />
                du {formatShortDateFr(compass.start_date)} au {formatShortDateFr(compass.end_date)}
              </button>
            )}
          </div>
          {mission && (
            <div className="text-right">
              <p className="font-mono text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl">
                {mission.finished ? "✓" : mission.left}
              </p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-faint">
                {mission.finished ? "Mission terminée" : "jours restants"}
              </p>
            </div>
          )}
        </div>

        {mission ? (
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-[11px] tabular-nums text-muted">
              <span>
                Jour <span className="font-semibold text-ink">{mission.day}</span> sur {mission.total}
              </span>
              <span>{Math.round(mission.pct)} % du chemin</span>
            </div>
            <ProgressBar value={mission.pct} height="h-2" />
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-line-strong p-4">
            <p className="text-sm text-ink">Donne-toi une durée. Un cap sans date, c&apos;est un souhait.</p>
            <p className="mt-1 text-xs text-muted">La mission commence aujourd&apos;hui. Tu pourras ajuster les dates.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {DURATIONS.map((d) => (
                <Button key={d.value} size="sm" variant={d.value === "365" ? "primary" : "secondary"} onClick={() => startMission(Number(d.value))}>
                  {d.label}
                </Button>
              ))}
            </div>
          </div>
        )}

        {editDates && mission && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Début">
              <input
                type="date"
                value={compass.start_date}
                onChange={(e) => e.target.value && setCompass((c) => ({ ...c, start_date: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="Fin">
              <input
                type="date"
                value={compass.end_date}
                onChange={(e) => e.target.value && setCompass((c) => ({ ...c, end_date: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
        )}
      </div>

      {/* Au dernier jour / Je suis quelqu'un */}
      <div className="grid gap-px bg-line md:grid-cols-2">
        <div className="bg-surface px-5 py-5 sm:px-6">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Flag className="h-4 w-4 text-good" />
            Au dernier jour, j&apos;ai réussi à…
          </p>
          <p className="mt-0.5 text-[11px] text-faint">2 ou 3 résultats concrets, vérifiables.</p>
          <EditableList
            items={compass.outcomes}
            onChange={(outcomes) => setCompass((c) => ({ ...c, outcomes }))}
            placeholder="Ex. : avoir 6 000 € de côté"
            numbered
          />
        </div>
        <div className="space-y-4 bg-surface px-5 py-5 sm:px-6">
          <div>
            <p className="text-sm font-semibold">Je suis quelqu&apos;un…</p>
            <p className="mt-0.5 text-[11px] text-faint">La personne que tu deviens. Au présent.</p>
            <TextArea
              rows={2}
              value={compass.identity}
              onChange={(e) => setCompass((c) => ({ ...c, identity: e.target.value }))}
              placeholder="Ex. : de calme, de fiable, qui tient parole envers lui-même"
              className="mt-2"
            />
          </div>
          <div>
            <p className="text-sm font-semibold">Mon pourquoi</p>
            <p className="mt-0.5 text-[11px] text-faint">Affiché chaque jour en haut de l&apos;écran.</p>
            <TextArea
              rows={2}
              value={data.settings.vision}
              onChange={(e) => updateSettings((p) => ({ ...p, vision: e.target.value }))}
              placeholder="Pourquoi tu fais tout ça ?"
              className="mt-2"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function EditableList({
  items,
  onChange,
  placeholder,
  numbered,
}: {
  items: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  numbered?: boolean;
}) {
  const [v, setV] = useState("");
  return (
    <div className="mt-3 space-y-1.5">
      {items.map((item, i) => (
        <div key={i} className="group flex items-center gap-2.5">
          {numbered ? (
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-good/15 font-mono text-[10px] font-semibold text-good">
              {i + 1}
            </span>
          ) : (
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-good/70" />
          )}
          <input
            value={item}
            onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
            onBlur={(e) => !e.target.value.trim() && onChange(items.filter((_, j) => j !== i))}
            className="min-w-0 flex-1 bg-transparent py-1 text-sm outline-none"
          />
          <IconButton
            label="Retirer"
            className="h-6 w-6 opacity-100 hover:text-bad sm:opacity-0 sm:group-hover:opacity-100"
            onClick={() => onChange(items.filter((_, j) => j !== i))}
          >
            <X className="h-3 w-3" />
          </IconButton>
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const t = v.trim();
          if (!t) return;
          onChange([...items, t]);
          setV("");
        }}
        className="flex items-center gap-2.5"
      >
        <Plus className="h-4 w-4 shrink-0 text-faint" />
        <input
          value={v}
          onChange={(e) => setV(e.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent py-1 text-sm outline-none placeholder:text-faint"
        />
        {v.trim() && (
          <Button type="submit" size="sm" variant="secondary">
            Ajouter
          </Button>
        )}
      </form>
    </div>
  );
}

/* ======================================================== Engagements */

function newCommitment(todayKey: string, compass: Compass): Commitment {
  return {
    id: `c_${Date.now()}`,
    label: "",
    unit: "",
    start_value: 0,
    target_value: 0,
    current_value: 0,
    start_date: todayKey,
    deadline: compass.end_date || addDays(todayKey, 90),
    source: "manual",
    direction: "up",
    history: [],
  };
}

export function CommitmentsCard() {
  const { compass, setCompass, todayKey, data } = useCompass();
  const [editing, setEditing] = useState<Commitment | null>(null);
  const savings = useMemo(() => commitmentCtx(data), [data]);
  const active = compass.commitments.filter((c) => !c.archived);

  const save = (c: Commitment) => {
    setCompass((cp) => {
      const exists = cp.commitments.some((x) => x.id === c.id);
      return {
        ...cp,
        commitments: exists ? cp.commitments.map((x) => (x.id === c.id ? c : x)) : [...cp.commitments, c],
      };
    });
    setEditing(null);
  };

  const remove = (id: string) => {
    setCompass((cp) => ({ ...cp, commitments: cp.commitments.filter((x) => x.id !== id) }));
    setEditing(null);
  };

  return (
    <Card
      id="engagements"
      icon={<Target className="h-4 w-4" />}
      title="Mes engagements"
      subtitle="Des objectifs chiffrés, avec le rythme à tenir. Tu vois tout de suite si tu es en avance ou en retard."
      action={
        <Button size="sm" variant="ghost" onClick={() => setEditing(newCommitment(todayKey, compass))}>
          <Plus className="h-3.5 w-3.5" /> Engagement
        </Button>
      }
    >
      {active.length === 0 ? (
        <button
          type="button"
          onClick={() => setEditing(newCommitment(todayKey, compass))}
          className="w-full rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted transition hover:border-line-strong hover:text-ink"
        >
          Ajoute ton premier engagement : une épargne, une distance, un nombre de candidatures…
        </button>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {active.map((c) => (
            <CommitmentTile key={c.id} c={c} savings={savings} todayKey={todayKey} onEdit={() => setEditing(c)} />
          ))}
        </div>
      )}

      <CommitmentModal
        value={editing}
        isNew={editing ? !compass.commitments.some((c) => c.id === editing.id) : false}
        onClose={() => setEditing(null)}
        onSave={save}
        onDelete={remove}
      />
    </Card>
  );
}

function CommitmentTile({
  c,
  savings,
  todayKey,
  onEdit,
}: {
  c: Commitment;
  savings: ValueCtx;
  todayKey: string;
  onEdit: () => void;
}) {
  const pace = computeCommitmentPace(c, todayKey, savings);
  const tone = PACE_TONE[pace.status];
  return (
    <div className="rounded-xl border border-line bg-canvas/40 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-snug">{c.label || "Sans titre"}</p>
          <p className="mt-0.5 text-[11px] text-faint">
            avant le {c.deadline ? formatShortDateFr(c.deadline) : "—"}
            {c.source === "savings" && " · suit ton épargne"}
            {c.source === "strava" && " · depuis Strava"}
          </p>
        </div>
        <Badge tone={tone}>{PACE_LABEL[pace.status]}</Badge>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-2">
        <p className="font-mono text-2xl font-semibold tabular-nums tracking-tight">
          {formatValue(pace.current, c.unit)}
        </p>
        <p className="font-mono text-xs tabular-nums text-muted">/ {formatValue(c.target_value, c.unit)}</p>
      </div>

      {/* Barre + repère « où je devrais être » */}
      <div className="relative mt-2">
        <ProgressBar value={pace.pct} tone={tone === "neutral" ? "info" : tone} height="h-2" />
        {pace.status !== "done" && pace.expectedPct > 0 && (
          <span
            className="absolute -top-1 h-4 w-0.5 rounded-full bg-ink/70"
            style={{ left: `calc(${Math.min(100, pace.expectedPct)}% - 1px)` }}
            title="Où tu devrais être aujourd'hui"
          />
        )}
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums text-muted">
        <span>
          Rythme : {formatValue(pace.expected, c.unit)} attendu
        </span>
        {pace.status !== "done" && pace.status !== "not_started" && (
          <span className={pace.gap >= 0 ? "text-good" : "text-warn"}>
            {pace.gap >= 0 ? "+" : "−"}
            {formatValue(Math.abs(pace.gap), c.unit)}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
        {c.source === "manual" ? <QuickUpdate c={c} /> : <span className="flex-1 text-[11px] text-faint">{c.source === "strava" ? "Calculé depuis Strava" : "Mis à jour depuis Finances"}</span>}
        <IconButton label="Modifier" onClick={onEdit} className="h-8 w-8">
          <PenLine className="h-3.5 w-3.5" />
        </IconButton>
      </div>
    </div>
  );
}

/** Mise à jour rapide de la valeur actuelle, avec historique. */
export function QuickUpdate({ c, compact }: { c: Commitment; compact?: boolean }) {
  const { setCompass, todayKey } = useCompass();
  const [v, setV] = useState("");
  const [saved, setSaved] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(v.replace(",", "."));
    if (v.trim() === "" || !Number.isFinite(n)) return;
    setCompass((cp) => ({
      ...cp,
      commitments: cp.commitments.map((x) =>
        x.id === c.id
          ? {
              ...x,
              current_value: n,
              history: [...x.history.filter((h) => h.date !== todayKey), { date: todayKey, value: n }],
            }
          : x
      ),
    }));
    setV("");
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <form onSubmit={submit} className="flex min-w-0 flex-1 items-center gap-2">
      <input
        inputMode="decimal"
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder={`${compact ? "Mettre à jour" : "Nouvelle valeur"}${c.unit ? ` (${c.unit})` : ""}`}
        className={cx(inputClass, "h-8 min-w-0 flex-1 text-xs")}
        aria-label={`Mettre à jour ${c.label}`}
      />
      <Button type="submit" size="sm" variant={saved ? "good" : "secondary"} disabled={!v.trim() && !saved}>
        {saved ? <Check className="h-3.5 w-3.5" /> : "OK"}
      </Button>
    </form>
  );
}

function CommitmentModal({
  value,
  isNew,
  onClose,
  onSave,
  onDelete,
}: {
  value: Commitment | null;
  isNew: boolean;
  onClose: () => void;
  onSave: (c: Commitment) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <Modal open={Boolean(value)} onClose={onClose} title={isNew ? "Nouvel engagement" : "Modifier l'engagement"} size="md">
      {value && <CommitmentForm key={value.id} initial={value} isNew={isNew} onSave={onSave} onDelete={onDelete} onCancel={onClose} />}
    </Modal>
  );
}

function CommitmentForm({
  initial,
  isNew,
  onSave,
  onDelete,
  onCancel,
}: {
  initial: Commitment;
  isNew: boolean;
  onSave: (c: Commitment) => void;
  onDelete: (id: string) => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState(initial);
  const [nums, setNums] = useState({
    start: String(initial.start_value || ""),
    target: String(initial.target_value || ""),
    current: String(initial.current_value || ""),
    step: initial.quick_step === undefined ? "" : String(initial.quick_step),
  });
  const { data } = useCockpit();
  const set = (p: Partial<Commitment>) => setF((x) => ({ ...x, ...p }));
  const toNum = (s: string) => Number(s.replace(",", ".")) || 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.label.trim()) return;
    const start = toNum(nums.start);
    const target = toNum(nums.target);
    const current = nums.current.trim() === "" ? start : toNum(nums.current);
    onSave({
      ...f,
      label: f.label.trim(),
      unit: f.source === "savings" ? "€" : f.unit.trim(),
      start_value: start,
      target_value: target,
      current_value: current,
      direction: target < start ? "down" : "up",
      quick_step: nums.step.trim() === "" ? undefined : Math.max(0, toNum(nums.step)),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Mon engagement">
        <input
          autoFocus
          value={f.label}
          onChange={(e) => set({ label: e.target.value })}
          placeholder="Ex. : Mettre de côté pour partir"
          className={inputClass}
        />
      </Field>
      <Segmented
        className="w-full"
        size="sm"
        value={f.source}
        onChange={(v) => set({ source: v as Commitment["source"] })}
        options={[
          { value: "manual", label: "À la main" },
          { value: "savings", label: "Mon épargne" },
          { value: "strava", label: "Strava" },
        ]}
      />
      {f.source === "strava" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Je compte">
            <select
              value={f.strava_metric ?? "count"}
              onChange={(e) => set({ strava_metric: e.target.value as Commitment["strava_metric"] })}
              className={inputClass}
            >
              <option value="count">Le nombre de séances</option>
              <option value="km">Les kilomètres</option>
              <option value="hours">Les heures</option>
            </select>
          </Field>
          <Field label="Activités">
            <select
              value={f.strava_filter ?? "all"}
              onChange={(e) => set({ strava_filter: e.target.value as Commitment["strava_filter"] })}
              className={inputClass}
            >
              <option value="all">Toutes</option>
              <option value="run">Course</option>
              <option value="ride">Vélo</option>
              <option value="walk">Marche / rando</option>
              <option value="workout">Muscu / renfo</option>
            </select>
          </Field>
          {!data.settings.integrations.strava && (
            <p className="col-span-2 text-[11px] text-warn">Connecte Strava dans Paramètres → Connexions pour que la valeur se remplisse.</p>
          )}
        </div>
      )}
      <div className="grid grid-cols-3 gap-3">
        <Field label="Au départ">
          <input inputMode="decimal" value={nums.start} onChange={(e) => setNums((n) => ({ ...n, start: e.target.value }))} placeholder="0" className={inputClass} />
        </Field>
        <Field label="Objectif">
          <input inputMode="decimal" value={nums.target} onChange={(e) => setNums((n) => ({ ...n, target: e.target.value }))} placeholder="6000" className={inputClass} />
        </Field>
        <Field label="Unité">
          <input
            value={f.source === "savings" ? "€" : f.unit}
            disabled={f.source === "savings"}
            onChange={(e) => set({ unit: e.target.value })}
            placeholder="€, km, kg…"
            className={inputClass}
          />
        </Field>
      </div>
      {f.source === "manual" && (
        <>
          <Field label="Où j'en suis aujourd'hui" hint="optionnel">
            <input inputMode="decimal" value={nums.current} onChange={(e) => setNums((n) => ({ ...n, current: e.target.value }))} placeholder="Même valeur qu'au départ" className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Bouton rapide" hint="0 = aucun">
              <input
                inputMode="decimal"
                value={nums.step}
                onChange={(e) => setNums((n) => ({ ...n, step: e.target.value }))}
                placeholder="1"
                className={inputClass}
              />
            </Field>
            <Field label="Coche aussi l'habitude">
              <select value={f.habit_id ?? "__auto"} onChange={(e) => set({ habit_id: e.target.value === "__auto" ? undefined : e.target.value })} className={inputClass}>
                <option value="__auto">Automatique</option>
                <option value="">Aucune</option>
                {data.settings.habits
                  .filter((h) => !h.archived)
                  .map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.label}
                    </option>
                  ))}
              </select>
            </Field>
          </div>
        </>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Je commence le">
          <input type="date" value={f.start_date} onChange={(e) => set({ start_date: e.target.value })} className={inputClass} />
        </Field>
        <Field label="Je l'atteins avant le">
          <input type="date" value={f.deadline} onChange={(e) => set({ deadline: e.target.value })} className={inputClass} />
        </Field>
      </div>
      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-faint">
        {toNum(nums.target) < toNum(nums.start) ? <TrendingDown className="h-3.5 w-3.5 shrink-0" /> : <TrendingUp className="h-3.5 w-3.5 shrink-0" />}
        Le cockpit calcule où tu devrais être chaque jour entre ces deux dates, et te dit si tu es en avance ou en retard.
      </p>
      <div className="flex items-center justify-between gap-2 border-t border-line pt-4">
        {!isNew ? (
          <Button type="button" variant="danger" size="sm" onClick={() => onDelete(f.id)}>
            Supprimer
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>
            Annuler
          </Button>
          <Button type="submit" variant="primary" disabled={!f.label.trim()}>
            Enregistrer
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Version compacte pour l'écran du jour. */
export function CommitmentsQuick({ onOpenCap }: { onOpenCap: () => void }) {
  const { compass, todayKey, data } = useCompass();
  const savings = useMemo(() => commitmentCtx(data), [data]);
  const active = compass.commitments.filter((c) => !c.archived);

  if (active.length === 0) {
    return (
      <button
        type="button"
        onClick={onOpenCap}
        className="flex w-full items-center gap-3 rounded-xl border border-dashed border-line px-4 py-3 text-left text-sm text-muted transition hover:border-line-strong hover:text-ink"
      >
        <Target className="h-4 w-4 shrink-0" />
        Fixe-toi des engagements chiffrés dans Mon cap pour suivre ton rythme ici.
      </button>
    );
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-medium text-muted">Mes engagements</p>
        <button type="button" onClick={onOpenCap} className="text-[11px] text-faint hover:text-ink">
          Tout voir
        </button>
      </div>
      <div className="space-y-2">
        {active.map((c) => {
          const pace = computeCommitmentPace(c, todayKey, savings);
          const tone = PACE_TONE[pace.status];
          return (
            <div key={c.id} className="rounded-xl border border-line bg-canvas/40 px-3.5 py-3">
              <div className="flex items-center gap-3">
                <span className="min-w-0 flex-1 truncate text-sm">{c.label}</span>
                <span className="font-mono text-xs tabular-nums text-muted">
                  {formatValue(pace.current, c.unit)} / {formatValue(c.target_value, c.unit)}
                </span>
                <Badge tone={tone}>{PACE_LABEL[pace.status]}</Badge>
              </div>
              <div className="relative mt-2">
                <ProgressBar value={pace.pct} tone={tone === "neutral" ? "info" : tone} />
                {pace.status !== "done" && pace.expectedPct > 0 && (
                  <span
                    className="absolute -top-0.5 h-2.5 w-0.5 rounded-full bg-ink/70"
                    style={{ left: `calc(${Math.min(100, pace.expectedPct)}% - 1px)` }}
                  />
                )}
              </div>
              {c.source === "manual" ? (
                <div className="mt-2.5">
                  <QuickUpdate c={c} compact />
                </div>
              ) : (
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-faint">
                  <Wallet className="h-3 w-3" /> {c.source === "strava" ? "Calculé depuis Strava" : "Suit ton épargne automatiquement"}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ========================================================= Lettre */

export function LetterCard() {
  const { compass, setCompass } = useCompass();
  const [open, setOpen] = useState(!compass.letter);
  return (
    <Card
      icon={<Mail className="h-4 w-4" />}
      title="Ma lettre du dernier jour"
      subtitle="Écris depuis le dernier jour de ta mission : où tu es, ce que tu vis, qui tu es devenu. À relire quand tu doutes."
      action={
        compass.letter && (
          <Button size="sm" variant="ghost" onClick={() => setOpen((v) => !v)}>
            {open ? "Fermer" : "Modifier"}
          </Button>
        )
      }
    >
      {open ? (
        <TextArea
          rows={8}
          value={compass.letter}
          onChange={(e) => setCompass((c) => ({ ...c, letter: e.target.value }))}
          placeholder="Ex. : Nous sommes le dernier jour. Je suis assis… Je repense à l'hiver où tout a commencé…"
          className="text-[15px] leading-relaxed"
        />
      ) : (
        <blockquote className="whitespace-pre-line border-l-2 border-good/50 pl-4 text-[15px] italic leading-relaxed text-ink/90">
          {compass.letter}
        </blockquote>
      )}
    </Card>
  );
}
