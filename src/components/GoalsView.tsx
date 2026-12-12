"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Archive,
  CalendarClock,
  Check,
  CheckCircle2,
  Compass,
  FolderKanban,
  Hourglass,
  Pause,
  Pencil,
  Play,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import {
  addDays,
  formatCountdownLabel,
  formatCurrencyEUR,
  formatRemaining48h,
  formatShortDateFr,
  getDaysRemaining,
} from "@/lib/date";
import type { ImpulseCategory, PhaseConfig, ProjectItem, ProjectStatus } from "@/types/cockpit";
import {
  Badge,
  Button,
  Card,
  cx,
  EmptyState,
  Field,
  IconButton,
  inputClass,
  Modal,
  ProgressBar,
  Segmented,
  TextArea,
} from "./ui";

export function GoalsView() {
  return (
    <div className="space-y-5">
      <PhasesCard />
      <ProjectsCard />
      <SasCard />
    </div>
  );
}

/* ================================================================ Phases */

function PhasesCard() {
  const { data, hydrated, todayKey, updateSettings } = useCockpit();
  const [editing, setEditing] = useState<PhaseConfig | null>(null);
  const phases = data.settings.phases;
  const activeIdx = Math.max(0, phases.findIndex((p) => p.id === data.settings.active_phase_id));
  const active = phases[activeIdx];

  const daysLeft = hydrated && active ? getDaysRemaining(active.target_date, todayKey) : null;
  // Progression temporelle : depuis la fin de la phase précédente (ou 30 j avant) jusqu'à l'échéance
  const startKey = activeIdx > 0 ? phases[activeIdx - 1].target_date : active ? addDays(active.target_date, -30) : todayKey;
  const total = active ? Math.max(1, getDaysRemaining(active.target_date, startKey)) : 1;
  const elapsed = active ? total - (daysLeft ?? total) : 0;
  const timePct = Math.max(0, Math.min(100, (elapsed / total) * 100));

  const savePhase = (p: PhaseConfig) => {
    updateSettings((prev) => {
      const exists = prev.phases.some((x) => x.id === p.id);
      return {
        ...prev,
        phases: exists ? prev.phases.map((x) => (x.id === p.id ? p : x)) : [...prev.phases, p],
      };
    });
    setEditing(null);
  };

  const removePhase = (id: string) => {
    updateSettings((prev) => {
      const next = prev.phases.filter((p) => p.id !== id);
      return {
        ...prev,
        phases: next,
        active_phase_id: prev.active_phase_id === id ? next[0]?.id ?? "" : prev.active_phase_id,
      };
    });
    setEditing(null);
  };

  return (
    <Card
      icon={<Compass className="h-4 w-4" />}
      title="Ton cap"
      subtitle="Les grandes phases de ton plan. Une seule est active à la fois."
      action={
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            setEditing({
              id: `phase-${Date.now()}`,
              name: `Phase ${phases.length + 1}`,
              subtitle: "",
              target_date: addDays(phases[phases.length - 1]?.target_date ?? todayKey, 60),
            })
          }
        >
          <Plus className="h-3.5 w-3.5" /> Phase
        </Button>
      }
    >
      {active && (
        <div className="mb-5 rounded-xl border border-line bg-canvas/40 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-good">Phase active</p>
              <h3 className="mt-1 text-lg font-semibold tracking-tight">{active.name}</h3>
              {active.subtitle && <p className="mt-0.5 text-sm text-muted">{active.subtitle}</p>}
            </div>
            <div className="text-right">
              <p
                className={cx(
                  "font-mono text-3xl font-semibold tabular-nums tracking-tight",
                  daysLeft !== null && daysLeft <= 14 ? "text-warn" : "text-ink"
                )}
              >
                {daysLeft !== null ? formatCountdownLabel(daysLeft) : "J-—"}
              </p>
              <p className="text-xs text-muted">échéance {formatShortDateFr(active.target_date)}</p>
            </div>
          </div>
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-[11px] text-faint">
              <span>Temps écoulé</span>
              <span className="tabular-nums">{Math.round(timePct)} %</span>
            </div>
            <ProgressBar value={timePct} tone={daysLeft !== null && daysLeft <= 14 ? "warn" : "info"} />
          </div>
        </div>
      )}

      <ol className="relative grid gap-2 sm:grid-cols-3">
        {phases.map((p, i) => {
          const isActive = p.id === active?.id;
          const isPast = i < activeIdx;
          const d = hydrated ? getDaysRemaining(p.target_date, todayKey) : null;
          return (
            <li
              key={p.id}
              className={cx(
                "group relative rounded-xl border p-3.5 transition",
                isActive ? "border-good/40 bg-good/[0.06]" : "border-line bg-canvas/30 hover:border-line-strong"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cx(
                    "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold",
                    isActive ? "bg-good text-canvas" : isPast ? "bg-white/10 text-muted" : "border border-line text-faint"
                  )}
                >
                  {isPast ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}
                </span>
                <div className="flex items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                  <IconButton label="Modifier" className="h-7 w-7" onClick={() => setEditing(p)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </IconButton>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-sm font-medium leading-snug">{p.name}</p>
              <p className="mt-1 text-[11px] tabular-nums text-faint">
                {formatShortDateFr(p.target_date)}
                {d !== null && ` · ${formatCountdownLabel(d)}`}
              </p>
              {!isActive && (
                <button
                  type="button"
                  onClick={() => updateSettings((prev) => ({ ...prev, active_phase_id: p.id }))}
                  className="mt-2 text-[11px] font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                >
                  Activer cette phase
                </button>
              )}
            </li>
          );
        })}
      </ol>

      <PhaseModal
        phase={editing}
        isNew={editing ? !phases.some((p) => p.id === editing.id) : false}
        onClose={() => setEditing(null)}
        onSave={savePhase}
        onDelete={phases.length > 1 ? removePhase : undefined}
      />
    </Card>
  );
}

function PhaseModal({
  phase,
  isNew,
  onClose,
  onSave,
  onDelete,
}: {
  phase: PhaseConfig | null;
  isNew: boolean;
  onClose: () => void;
  onSave: (p: PhaseConfig) => void;
  onDelete?: (id: string) => void;
}) {
  const [draft, setDraft] = useState<PhaseConfig | null>(phase);
  useEffect(() => {
    queueMicrotask(() => setDraft(phase));
  }, [phase]);
  if (!draft) return null;
  return (
    <Modal
      open={Boolean(phase)}
      onClose={onClose}
      title={isNew ? "Nouvelle phase" : "Modifier la phase"}
      footer={
        <div className="flex items-center justify-between gap-2">
          {!isNew && onDelete ? (
            <Button variant="danger" size="sm" onClick={() => onDelete(draft.id)}>
              <Trash2 className="h-3.5 w-3.5" /> Supprimer
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Annuler
            </Button>
            <Button variant="primary" onClick={() => draft.name.trim() && onSave(draft)}>
              Enregistrer
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Nom">
          <input className={inputClass} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </Field>
        <Field label="Objectif de la phase" hint="optionnel">
          <input
            className={inputClass}
            value={draft.subtitle}
            onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
            placeholder="Ce que tu dois avoir accompli à la fin"
          />
        </Field>
        <Field label="Date cible">
          <input
            type="date"
            className={cx(inputClass, "font-mono")}
            value={draft.target_date}
            onChange={(e) => e.target.value && setDraft({ ...draft, target_date: e.target.value })}
          />
        </Field>
      </div>
    </Modal>
  );
}

/* ============================================================== Projets */

const STATUS_META: Record<ProjectStatus, { label: string; tone: "good" | "neutral" | "info" }> = {
  active: { label: "Actif", tone: "good" },
  paused: { label: "En pause", tone: "neutral" },
  completed: { label: "Terminé", tone: "info" },
};

function ProjectsCard() {
  const { data, addProject } = useCockpit();
  const [filter, setFilter] = useState<ProjectStatus>("active");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", next_step: "", deadline: "" });

  const counts = useMemo(() => {
    const c: Record<ProjectStatus, number> = { active: 0, paused: 0, completed: 0 };
    for (const p of data.projects) c[p.status]++;
    return c;
  }, [data.projects]);

  const list = data.projects.filter((p) => p.status === filter);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    addProject({
      name: form.name,
      description: form.description,
      next_step: form.next_step,
      deadline: form.deadline || null,
      status: counts.active >= 3 ? "paused" : "active",
    });
    setForm({ name: "", description: "", next_step: "", deadline: "" });
    setCreating(false);
  };

  return (
    <Card
      id="projects"
      icon={<FolderKanban className="h-4 w-4" />}
      title="Projets"
      subtitle="Garde 2 à 3 projets actifs maximum. Le reste attend son tour."
      action={
        <Button size="sm" variant="primary" onClick={() => setCreating(true)}>
          <Plus className="h-3.5 w-3.5" /> Projet
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Segmented
          size="sm"
          value={filter}
          onChange={setFilter}
          options={(["active", "paused", "completed"] as const).map((s) => ({
            value: s,
            label: (
              <span className="inline-flex items-center gap-1.5">
                {STATUS_META[s].label}
                <span className="tabular-nums text-faint">{counts[s]}</span>
              </span>
            ),
          }))}
        />
        {counts.active > 3 && (
          <Badge tone="warn">
            <ShieldAlert className="h-3 w-3" /> {counts.active} projets actifs : trop de dispersion
          </Badge>
        )}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title={filter === "active" ? "Aucun projet actif" : filter === "paused" ? "Rien en pause" : "Aucun projet terminé pour l'instant"}
          text={filter === "active" ? "Un projet = un résultat concret + une prochaine étape claire." : undefined}
          action={
            filter === "active" ? (
              <Button variant="secondary" size="sm" onClick={() => setCreating(true)}>
                <Plus className="h-3.5 w-3.5" /> Créer un projet
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((p) => (
            <ProjectTile key={p.id} project={p} />
          ))}
        </div>
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="Nouveau projet"
        subtitle={counts.active >= 3 ? "Tu as déjà 3 projets actifs : celui-ci sera créé en pause." : undefined}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreating(false)}>
              Annuler
            </Button>
            <Button variant="primary" type="submit" form="new-project">
              Créer
            </Button>
          </div>
        }
      >
        <form id="new-project" onSubmit={submit} className="space-y-4">
          <Field label="Nom du projet">
            <input
              autoFocus
              className={inputClass}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex. : Lancer mon offre freelance"
            />
          </Field>
          <Field label="Résultat attendu" hint="optionnel">
            <TextArea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="À quoi ressemble « terminé » ?"
            />
          </Field>
          <Field label="Prochaine étape">
            <input
              className={inputClass}
              value={form.next_step}
              onChange={(e) => setForm({ ...form, next_step: e.target.value })}
              placeholder="L'action physique suivante, très concrète"
            />
          </Field>
          <Field label="Échéance" hint="optionnel">
            <input
              type="date"
              className={cx(inputClass, "font-mono")}
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
            />
          </Field>
        </form>
      </Modal>
    </Card>
  );
}

function ProjectTile({ project: p }: { project: ProjectItem }) {
  const { hydrated, todayKey, updateProject, deleteProject } = useCockpit();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const daysLeft = hydrated && p.deadline ? getDaysRemaining(p.deadline, todayKey) : null;
  const set = (patch: Partial<ProjectItem>) => updateProject(p.id, (prev) => ({ ...prev, ...patch }));

  return (
    <div className="group flex flex-col rounded-xl border border-line bg-canvas/40 p-4 transition hover:border-line-strong">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <input
            value={p.name}
            onChange={(e) => set({ name: e.target.value })}
            className="w-full bg-transparent text-sm font-semibold text-ink outline-none"
          />
          {p.description && <p className="mt-0.5 line-clamp-2 text-xs text-muted">{p.description}</p>}
        </div>
        {daysLeft !== null && (
          <Badge tone={daysLeft < 0 ? "bad" : daysLeft <= 7 ? "warn" : "neutral"}>
            <CalendarClock className="h-3 w-3" />
            {formatCountdownLabel(daysLeft)}
          </Badge>
        )}
      </div>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span className="text-faint">Avancement</span>
          <span className="font-mono tabular-nums text-ink">{p.progress} %</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={p.progress}
          onChange={(e) => set({ progress: Number(e.target.value) })}
          className="w-full accent-[#34d399]"
          aria-label="Avancement"
        />
      </div>

      <div className="mt-3">
        <p className="mb-1 text-[11px] text-faint">Prochaine étape</p>
        <input
          value={p.next_step}
          onChange={(e) => set({ next_step: e.target.value })}
          placeholder="Quelle est la prochaine action ?"
          className={cx(inputClass, "py-2 text-xs")}
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
        <input
          type="date"
          value={p.deadline ?? ""}
          onChange={(e) => set({ deadline: e.target.value || null })}
          className="rounded-lg bg-transparent px-1 py-1 font-mono text-[11px] text-muted outline-none hover:text-ink"
          aria-label="Échéance"
        />
        <div className="flex items-center gap-0.5">
          {p.status !== "active" && (
            <IconButton label="Activer" className="h-8 w-8" onClick={() => set({ status: "active" })}>
              <Play className="h-3.5 w-3.5" />
            </IconButton>
          )}
          {p.status === "active" && (
            <IconButton label="Mettre en pause" className="h-8 w-8" onClick={() => set({ status: "paused" })}>
              <Pause className="h-3.5 w-3.5" />
            </IconButton>
          )}
          {p.status !== "completed" && (
            <IconButton
              label="Marquer terminé"
              className="h-8 w-8 hover:text-good"
              onClick={() => set({ status: "completed", progress: 100 })}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
            </IconButton>
          )}
          {confirmDelete ? (
            <Button size="sm" variant="danger" onClick={() => deleteProject(p.id)} onBlur={() => setConfirmDelete(false)}>
              Supprimer ?
            </Button>
          ) : (
            <IconButton label="Supprimer" className="h-8 w-8 hover:text-bad" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-3.5 w-3.5" />
            </IconButton>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================= Sas 48h */

const IMPULSE_CATEGORIES: ImpulseCategory[] = ["Achat important", "Déménagement", "Changement de cap", "Autre"];

function SasCard() {
  const { data, addImpulseDecision, resolveImpulseDecision, deleteImpulseDecision } = useCockpit();
  const [now, setNow] = useState(0);
  const [form, setForm] = useState({ title: "", category: "Achat important" as ImpulseCategory, amount: "", note: "" });
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    queueMicrotask(tick);
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  const pending = data.impulse_decisions.filter((d) => d.status === "pending");
  const resolved = data.impulse_decisions.filter((d) => d.status !== "pending");
  const savedByAbandon = resolved
    .filter((d) => d.status === "abandoned" && d.amount)
    .reduce((s, d) => s + (d.amount ?? 0), 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const amt = Number(form.amount);
    addImpulseDecision({
      title: form.title,
      category: form.category,
      amount: form.amount && !Number.isNaN(amt) ? amt : null,
      note: form.note,
    });
    setForm({ title: "", category: "Achat important", amount: "", note: "" });
    setShowForm(false);
  };

  return (
    <Card
      id="sas"
      icon={<Hourglass className="h-4 w-4" />}
      title="Sas anti-impulsion · 48 h"
      subtitle="Une grosse envie ? Elle passe par le sas. Tu ne peux trancher qu'après 48 h à tête froide."
      action={
        !showForm && (
          <Button size="sm" variant="secondary" onClick={() => setShowForm(true)}>
            <Plus className="h-3.5 w-3.5" /> Décision
          </Button>
        )
      }
    >
      {showForm && (
        <form onSubmit={submit} className="mb-5 space-y-3 rounded-xl border border-line bg-canvas/40 p-4">
          <input
            autoFocus
            className={inputClass}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Ex. : Acheter un nouvel iPhone"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              className={inputClass}
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as ImpulseCategory })}
            >
              {IMPULSE_CATEGORIES.map((c) => (
                <option key={c} value={c} className="bg-surface">
                  {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              className={cx(inputClass, "font-mono")}
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="Montant €"
            />
          </div>
          <input
            className={inputClass}
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            placeholder="Pourquoi j'en ai envie, maintenant ?"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}>
              Annuler
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Mettre au sas
            </Button>
          </div>
        </form>
      )}

      {pending.length === 0 && !showForm ? (
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6" />}
          title="Aucune décision en attente"
          text="Le prochain achat impulsif ou changement de plan soudain : mets-le ici d'abord."
        />
      ) : (
        <div className="space-y-2.5">
          {pending.map((d) => {
            const st = formatRemaining48h(d.unlock_at, now);
            return (
              <div key={d.id} className="rounded-xl border border-line bg-canvas/40 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{d.title}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {d.category}
                      {d.amount !== null && ` · ${formatCurrencyEUR(d.amount)}`}
                    </p>
                    {d.note && <p className="mt-1.5 text-xs italic text-faint">« {d.note} »</p>}
                  </div>
                  <IconButton label="Supprimer" className="h-8 w-8 hover:text-bad" onClick={() => deleteImpulseDecision(d.id)}>
                    <X className="h-3.5 w-3.5" />
                  </IconButton>
                </div>
                <div className="mt-3">
                  <div className="mb-1.5 flex justify-between text-[11px]">
                    <span className={st.unlocked ? "text-good" : "text-warn"}>{st.label}</span>
                    <span className="tabular-nums text-faint">{st.progressPct} %</span>
                  </div>
                  <ProgressBar value={st.progressPct} tone={st.unlocked ? "good" : "warn"} />
                </div>
                {st.unlocked && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button size="sm" variant="good" onClick={() => resolveImpulseDecision(d.id, "abandoned")}>
                      <Archive className="h-3.5 w-3.5" /> J&apos;abandonne
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => resolveImpulseDecision(d.id, "validated")}>
                      <Check className="h-3.5 w-3.5" /> Je valide
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {resolved.length > 0 && (
        <div className="mt-5 border-t border-line pt-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-muted">Historique</span>
            {savedByAbandon > 0 && (
              <span className="text-good">{formatCurrencyEUR(savedByAbandon)} économisés grâce au sas</span>
            )}
          </div>
          <ul className="divide-y divide-line">
            {resolved.slice(0, 6).map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                <span className="truncate text-muted">{d.title}</span>
                <Badge tone={d.status === "abandoned" ? "good" : "neutral"}>
                  {d.status === "abandoned" ? "Abandonnée" : "Validée"}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
