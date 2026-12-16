"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, Plus, Trash2, Users } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { formatShortDateFr } from "@/lib/date";
import { BUSINESS_HABIT, BUSINESS_PLAN } from "@/lib/businessPlan";
import {
  bumpCommitmentValue,
  CHANNEL_LABEL,
  countReached,
  createProspect,
  isFollowupDue,
  PROSPECT_CHANNELS,
  PROSPECT_STATUSES,
  prospectCounters,
  STATUS_LABEL,
  transitionProspect,
} from "@/lib/prospects";
import type { Prospect, ProspectChannel, ProspectStatus } from "@/types/cockpit";
import { toast } from "./Toaster";
import { Badge, Button, Card, cx, EmptyState, Field, IconButton, inputClass, Segmented, Stat, TextArea, type Tone } from "./ui";

type Filter = "all" | "due" | ProspectStatus;

const STATUS_TONE: Record<ProspectStatus, Tone> = {
  a_contacter: "neutral",
  contacte: "info",
  relance: "warn",
  rdv: "focus",
  signe: "good",
  perdu: "bad",
};

/** Ordre d'affichage : ce qui attend une action d'abord, les dossiers clos à la fin. */
const STATUS_RANK: Record<ProspectStatus, number> = {
  rdv: 0,
  relance: 1,
  contacte: 2,
  a_contacter: 3,
  signe: 4,
  perdu: 5,
};

export function ProspectsCard() {
  const { data, hydrated, todayKey, addProspect, updateProspect, deleteProspect, updateSettings, updateDailyLog } =
    useCockpit();
  const prospects = data.prospects;
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ agency: "", contact: "", city: "", channel: "reseau" as ProspectChannel });

  const { contactsToday, followupsDue: dueCount } = prospectCounters(prospects, todayKey);
  const goal = BUSINESS_PLAN.dailyContacts;

  const visible = useMemo(() => {
    const list = prospects.filter((p) =>
      filter === "all" ? true : filter === "due" ? isFollowupDue(p, todayKey) : p.status === filter
    );
    return [...list].sort((a, b) => {
      const due = Number(isFollowupDue(b, todayKey)) - Number(isFollowupDue(a, todayKey));
      if (due) return due;
      const rank = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      if (rank) return rank;
      return (a.next_followup ?? "9999").localeCompare(b.next_followup ?? "9999") || b.created_at.localeCompare(a.created_at);
    });
  }, [prospects, filter, todayKey]);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.agency.trim()) return;
    addProspect(createProspect(draft, todayKey));
    setDraft((d) => ({ ...d, agency: "", contact: "", city: "" }));
  };

  const setStatus = (p: Prospect, status: ProspectStatus) => {
    const { next, bumps } = transitionProspect(p, status, todayKey);
    if (next === p) return;
    const commitments = data.settings.compass.commitments;
    const applied = bumps.filter((b) => commitments.some((c) => c.id === b.commitmentId));

    updateProspect(p.id, () => next);
    if (applied.length > 0) {
      updateSettings((prev) => applied.reduce((s, b) => bumpCommitmentValue(s, b.commitmentId, b.delta, todayKey), prev));
    }

    // 20 contacts dans la journée : l'habitude « Prospection » se coche toute seule.
    const habitExists = data.settings.habits.some((h) => h.id === BUSINESS_HABIT.id && !h.archived);
    const habitDone = Boolean(data.daily_logs[todayKey]?.habits_completed?.[BUSINESS_HABIT.id]);
    const after = countReached(
      prospects.map((x) => (x.id === p.id ? next : x)),
      "contacte",
      todayKey,
      todayKey
    );
    const checkHabit = habitExists && !habitDone && after >= goal;
    if (checkHabit) {
      updateDailyLog(todayKey, (prev) => ({
        ...prev,
        habits_completed: { ...prev.habits_completed, [BUSINESS_HABIT.id]: true },
      }));
    }

    const extras = applied.map((b) => {
      const c = commitments.find((x) => x.id === b.commitmentId);
      return `${c?.label ?? b.commitmentId} +${b.delta}`;
    });
    if (checkHabit) extras.push(`« ${BUSINESS_HABIT.label} » coché`);
    toast(`${p.agency} : ${STATUS_LABEL[status]}${extras.length ? ` · ${extras.join(" · ")}` : ""}`, {
      undo: () => {
        updateProspect(p.id, () => p);
        if (applied.length > 0) {
          updateSettings((prev) =>
            applied.reduce((s, b) => bumpCommitmentValue(s, b.commitmentId, -b.delta, todayKey), prev)
          );
        }
        if (checkHabit) {
          updateDailyLog(todayKey, (prev) => ({
            ...prev,
            habits_completed: { ...prev.habits_completed, [BUSINESS_HABIT.id]: false },
          }));
        }
      },
    });
  };

  const remove = (p: Prospect) => {
    deleteProspect(p.id);
    setOpenId(null);
    toast(`${p.agency} supprimé`, { undo: () => addProspect(p) });
  };

  const countBy = (s: ProspectStatus) => prospects.filter((p) => p.status === s).length;
  const filterOptions: Array<{ value: Filter; label: React.ReactNode }> = [
    { value: "all", label: `Tous · ${prospects.length}` },
    { value: "due", label: `À relancer · ${dueCount}` },
    ...PROSPECT_STATUSES.map((s) => ({ value: s.value as Filter, label: `${s.label} · ${countBy(s.value)}` })),
  ];

  return (
    <Card
      id="prospects"
      icon={<Users className="h-4 w-4" />}
      title="Prospects"
      subtitle="Tes agences, une ligne chacune : un clic pour changer de statut."
    >
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Stat
          label="Contacts aujourd'hui"
          value={hydrated ? `${contactsToday}/${goal}` : "—"}
          tone={contactsToday >= goal ? "good" : "neutral"}
        />
        <Stat label="Relances dues" value={hydrated ? dueCount : "—"} tone={dueCount > 0 ? "warn" : "neutral"} hint="aujourd'hui ou en retard" />
        <Stat label="Rendez-vous" value={countBy("rdv")} tone="focus" />
        <Stat label="Signés" value={countBy("signe")} tone="good" />
      </div>

      <form onSubmit={add} className="mt-4 grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr_auto_auto]">
        <input
          value={draft.agency}
          onChange={(e) => setDraft({ ...draft, agency: e.target.value })}
          placeholder="Agence"
          aria-label="Agence"
          className={inputClass}
        />
        <input
          value={draft.contact}
          onChange={(e) => setDraft({ ...draft, contact: e.target.value })}
          placeholder="Contact"
          aria-label="Contact"
          className={inputClass}
        />
        <input
          value={draft.city}
          onChange={(e) => setDraft({ ...draft, city: e.target.value })}
          placeholder="Ville"
          aria-label="Ville"
          className={inputClass}
        />
        <select
          value={draft.channel}
          onChange={(e) => setDraft({ ...draft, channel: e.target.value as ProspectChannel })}
          aria-label="Canal"
          className={cx(inputClass, "sm:w-auto")}
        >
          {PROSPECT_CHANNELS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <Button type="submit" variant="primary" disabled={!hydrated || !draft.agency.trim()}>
          <Plus className="h-4 w-4" /> Ajouter
        </Button>
      </form>

      {prospects.length > 0 && (
        <div className="-mx-1 mt-4 overflow-x-auto px-1 pb-1">
          <Segmented size="sm" value={filter} onChange={setFilter} options={filterOptions} />
        </div>
      )}

      <div className="mt-3">
        {prospects.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="Aucun prospect pour l'instant"
            text={`Ajoute ta première agence ci-dessus. Objectif : ${goal} contacts par jour ouvré.`}
          />
        ) : visible.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">Aucun prospect dans ce filtre.</p>
        ) : (
          <ul className="space-y-2">
            {visible.map((p) => (
              <ProspectRow
                key={p.id}
                prospect={p}
                todayKey={todayKey}
                open={openId === p.id}
                onToggle={() => setOpenId((id) => (id === p.id ? null : p.id))}
                onStatus={(s) => setStatus(p, s)}
                onChange={(patch) => updateProspect(p.id, (prev) => ({ ...prev, ...patch }))}
                onDelete={() => remove(p)}
              />
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

function ProspectRow({
  prospect: p,
  todayKey,
  open,
  onToggle,
  onStatus,
  onChange,
  onDelete,
}: {
  prospect: Prospect;
  todayKey: string;
  open: boolean;
  onToggle: () => void;
  onStatus: (s: ProspectStatus) => void;
  onChange: (patch: Partial<Prospect>) => void;
  onDelete: () => void;
}) {
  const due = isFollowupDue(p, todayKey);
  const meta = [p.contact, p.city].filter(Boolean).join(" · ");

  return (
    <li className={cx("rounded-xl border bg-canvas/40 px-3.5 py-3", due ? "border-warn/40" : "border-line")}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate text-sm font-medium text-ink">{p.agency}</span>
            <Badge>{CHANNEL_LABEL[p.channel]}</Badge>
            {due && <Badge tone="warn">Relance due</Badge>}
          </div>
          <p className="mt-0.5 text-xs text-muted">
            {meta || "Contact à préciser"}
            {p.last_contact_date && <> · dernier contact {formatShortDateFr(p.last_contact_date)}</>}
            {p.next_followup && (p.status === "contacte" || p.status === "relance") && (
              <> · relance {formatShortDateFr(p.next_followup)}</>
            )}
          </p>
        </div>
        <IconButton label={open ? "Replier" : "Détails"} onClick={onToggle} className="h-8 w-8">
          <ChevronDown className={cx("h-4 w-4 transition", open && "rotate-180")} />
        </IconButton>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`Statut de ${p.agency}`}>
        {PROSPECT_STATUSES.map((s) => {
          const active = p.status === s.value;
          return (
            <button
              key={s.value}
              type="button"
              aria-pressed={active}
              onClick={() => onStatus(s.value)}
              className={cx(
                "rounded-full border px-2.5 py-1 text-[11px] font-medium transition active:scale-95",
                active
                  ? cx("border-transparent", TONE_CHIP[STATUS_TONE[s.value]])
                  : "border-line text-muted hover:border-line-strong hover:text-ink"
              )}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      {open && (
        <div className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
          <Field label="Agence">
            <input value={p.agency} onChange={(e) => onChange({ agency: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Contact">
            <input value={p.contact} onChange={(e) => onChange({ contact: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Ville">
            <input value={p.city} onChange={(e) => onChange({ city: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Canal">
            <select
              value={p.channel}
              onChange={(e) => onChange({ channel: e.target.value as ProspectChannel })}
              className={inputClass}
            >
              {PROSPECT_CHANNELS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Dernier contact">
            <input
              type="date"
              value={p.last_contact_date ?? ""}
              onChange={(e) => onChange({ last_contact_date: e.target.value || null })}
              className={inputClass}
            />
          </Field>
          <Field label="Prochaine relance">
            <input
              type="date"
              value={p.next_followup ?? ""}
              onChange={(e) => onChange({ next_followup: e.target.value || null })}
              className={inputClass}
            />
          </Field>
          <Field label="Note" className="sm:col-span-2">
            <TextArea
              rows={2}
              value={p.note}
              onChange={(e) => onChange({ note: e.target.value })}
              placeholder="Ce qu'il a dit, ce qu'il faut préparer…"
            />
          </Field>
          <div className="sm:col-span-2">
            <Button size="sm" variant="danger" onClick={onDelete}>
              <Trash2 className="h-3.5 w-3.5" /> Supprimer
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

const TONE_CHIP: Record<Tone, string> = {
  good: "bg-good/15 text-good",
  info: "bg-info/15 text-info",
  warn: "bg-warn/15 text-warn",
  bad: "bg-bad/15 text-bad",
  focus: "bg-focus/15 text-focus",
  neutral: "bg-white/[0.08] text-ink",
};
