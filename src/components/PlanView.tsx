"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Anchor,
  Archive,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  Lightbulb,
  Quote,
  ScrollText,
  Users,
  FolderKanban,
  Hourglass,
  Pause,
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
import { SUGGESTED_RULES } from "@/lib/defaults";
import type { Anchors, ImpulseCategory, PhaseConfig, ProjectItem, ProjectStatus } from "@/types/cockpit";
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

export function PlanView() {
  return (
    <div className="space-y-5">
      <VisionCard />
      <PhasesCard />
      <AnchorsCard />
      <SasCard />
      <ProjectsCard />
    </div>
  );
}

/* ================================================================ Vision */

function VisionCard() {
  const { data, updateSettings } = useCockpit();
  return (
    <Card
      icon={<Quote className="h-4 w-4" />}
      title="Mon pourquoi"
      subtitle="La phrase qui te rappelle pourquoi tu fais tout ça. Affichée chaque jour en haut de l'écran."
    >
      <TextArea
        rows={3}
        value={data.settings.vision}
        onChange={(e) => updateSettings((p) => ({ ...p, vision: e.target.value }))}
        placeholder="Ex. : Me reconstruire, mettre de côté pour partir, et redevenir quelqu'un dont je suis fier."
        className="text-[15px]"
      />
    </Card>
  );
}

/* ================================================================ Phases */

function PhasesCard() {
  const { data, hydrated, todayKey, updateSettings } = useCockpit();
  const [editing, setEditing] = useState<PhaseConfig | null>(null);
  const phases = data.settings.phases;
  const activeIdx = Math.max(0, phases.findIndex((p) => p.id === data.settings.active_phase_id));
  const [openId, setOpenId] = useState<string | null>(null);
  const expandedId = openId ?? phases[activeIdx]?.id ?? null;

  const updatePhase = (id: string, fn: (p: PhaseConfig) => PhaseConfig) =>
    updateSettings((prev) => ({ ...prev, phases: prev.phases.map((p) => (p.id === id ? fn(p) : p)) }));

  const savePhase = (p: PhaseConfig) => {
    updateSettings((prev) => {
      const exists = prev.phases.some((x) => x.id === p.id);
      return { ...prev, phases: exists ? prev.phases.map((x) => (x.id === p.id ? p : x)) : [...prev.phases, p] };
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
      title="Mon plan, étape par étape"
      subtitle="Pas toute ta vie : juste les prochains mois, découpés en actions concrètes."
      action={
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            setEditing({
              id: `phase-${Date.now()}`,
              name: `Étape ${phases.length + 1}`,
              subtitle: "",
              target_date: addDays(phases[phases.length - 1]?.target_date ?? todayKey, 60),
              steps: [],
            })
          }
        >
          <Plus className="h-3.5 w-3.5" /> Étape
        </Button>
      }
    >
      <ol className="relative space-y-3">
        {phases.map((p, i) => {
          const isActive = i === activeIdx;
          const isPast = i < activeIdx;
          const open = expandedId === p.id;
          const steps = p.steps ?? [];
          const done = steps.filter((s) => s.done).length;
          const d = hydrated ? getDaysRemaining(p.target_date, todayKey) : null;
          return (
            <li key={p.id} className="relative">
              {i < phases.length - 1 && (
                <span className="absolute left-[15px] top-10 bottom-[-12px] w-px bg-line" aria-hidden />
              )}
              <div
                className={cx(
                  "rounded-xl border transition",
                  isActive ? "border-good/35 bg-good/[0.05]" : "border-line bg-canvas/30"
                )}
              >
                <button
                  type="button"
                  onClick={() => setOpenId(open ? "__none__" : p.id)}
                  className="flex w-full items-start gap-3 p-3.5 text-left"
                >
                  <span
                    className={cx(
                      "relative z-10 mt-0.5 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                      isActive ? "bg-good text-canvas" : isPast ? "bg-surface-3 text-muted" : "border border-line-strong bg-surface text-faint"
                    )}
                  >
                    {isPast ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{p.name}</span>
                      {isActive && <Badge tone="good">En cours</Badge>}
                    </span>
                    {p.subtitle && <span className="mt-0.5 block text-xs text-muted">{p.subtitle}</span>}
                    <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums text-faint">
                      <span>
                        jusqu&apos;au {formatShortDateFr(p.target_date)}
                        {d !== null && ` · ${formatCountdownLabel(d)}`}
                      </span>
                      {steps.length > 0 && (
                        <span className={done === steps.length ? "text-good" : ""}>
                          {done}/{steps.length} actions
                        </span>
                      )}
                    </span>
                    {steps.length > 0 && (
                      <ProgressBar className="mt-2" value={(done / steps.length) * 100} tone={isActive ? "good" : "info"} />
                    )}
                  </span>
                  <ChevronDown className={cx("mt-1 h-4 w-4 shrink-0 text-faint transition", open && "rotate-180")} />
                </button>

                {open && (
                  <div className="space-y-1.5 border-t border-line px-3.5 pb-3.5 pt-3 sm:pl-[58px]">
                    {steps.map((st) => (
                      <div key={st.id} className="group flex items-center gap-2">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={st.done}
                          onClick={() =>
                            updatePhase(p.id, (ph) => ({
                              ...ph,
                              steps: (ph.steps ?? []).map((x) => (x.id === st.id ? { ...x, done: !x.done } : x)),
                            }))
                          }
                          className={cx(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition",
                            st.done ? "border-transparent bg-good text-canvas" : "border-line-strong hover:border-faint"
                          )}
                        >
                          {st.done && <Check className="h-3 w-3" strokeWidth={3} />}
                        </button>
                        <input
                          value={st.label}
                          onChange={(e) =>
                            updatePhase(p.id, (ph) => ({
                              ...ph,
                              steps: (ph.steps ?? []).map((x) => (x.id === st.id ? { ...x, label: e.target.value } : x)),
                            }))
                          }
                          className={cx(
                            "min-w-0 flex-1 bg-transparent py-1 text-sm outline-none",
                            st.done && "text-muted line-through decoration-faint"
                          )}
                        />
                        <IconButton
                          label="Supprimer l'action"
                          className="h-7 w-7 opacity-100 hover:text-bad sm:opacity-0 sm:group-hover:opacity-100"
                          onClick={() =>
                            updatePhase(p.id, (ph) => ({ ...ph, steps: (ph.steps ?? []).filter((x) => x.id !== st.id) }))
                          }
                        >
                          <X className="h-3.5 w-3.5" />
                        </IconButton>
                      </div>
                    ))}
                    <AddLine
                      placeholder="Ajouter une action concrète (ex. : prendre RDV chez le psy)"
                      onAdd={(label) =>
                        updatePhase(p.id, (ph) => ({
                          ...ph,
                          steps: [...(ph.steps ?? []), { id: `st_${Date.now()}`, label, done: false }],
                        }))
                      }
                    />
                    <div className="flex flex-wrap gap-3 pt-2 text-[11px]">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => updateSettings((prev) => ({ ...prev, active_phase_id: p.id }))}
                          className="font-medium text-good underline-offset-4 hover:underline"
                        >
                          Passer à cette étape
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditing(p)}
                        className="text-muted underline-offset-4 hover:text-ink hover:underline"
                      >
                        Renommer / changer la date
                      </button>
                    </div>
                  </div>
                )}
              </div>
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

function AddLine({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const [v, setV] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const t = v.trim();
        if (!t) return;
        onAdd(t);
        setV("");
      }}
      className="flex items-center gap-2"
    >
      <Plus className="h-4 w-4 shrink-0 text-faint" />
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-ink outline-none placeholder:text-faint"
      />
      {v.trim() && (
        <Button type="submit" size="sm" variant="secondary">
          Ajouter
        </Button>
      )}
    </form>
  );
}

/* =============================================================== Repères */

const ANCHOR_SECTIONS: Array<{
  key: keyof Anchors;
  title: string;
  hint: string;
  placeholder: string;
  icon: React.ReactNode;
}> = [
  {
    key: "rules",
    title: "Mes règles",
    hint: "Ce que tu t'engages à faire (ou ne pas faire), même quand l'émotion pousse dans l'autre sens.",
    placeholder: "Ex. : pas de grande décision sans 48 h de recul",
    icon: <ScrollText className="h-4 w-4" />,
  },
  {
    key: "truths",
    title: "Ce que je sais de moi",
    hint: "Tes schémas et tes forces. À relire quand tu doutes.",
    placeholder: "Ex. : je suis heureux quand je rencontre du monde",
    icon: <Lightbulb className="h-4 w-4" />,
  },
  {
    key: "people",
    title: "Les personnes que je peux appeler",
    hint: "Quand ça ne va pas, tu appelles l'une d'elles au lieu de t'isoler.",
    placeholder: "Ex. : Maman",
    icon: <Users className="h-4 w-4" />,
  },
];

function AnchorsCard() {
  const { data, updateSettings } = useCockpit();
  const anchors = data.settings.anchors;
  const setList = (key: keyof Anchors, list: string[]) =>
    updateSettings((p) => ({ ...p, anchors: { ...p.anchors, [key]: list } }));
  const missingSuggestions = SUGGESTED_RULES.filter((r) => !anchors.rules.includes(r));

  return (
    <Card
      id="reperes"
      icon={<Anchor className="h-4 w-4" />}
      title="Mes repères"
      subtitle="Ce que tu sais quand tu as la tête claire, écrit pour les jours où tu ne l'as plus. Ils s'affichent dans « Coup de mou »."
    >
      <div className="grid gap-4 lg:grid-cols-3">
        {ANCHOR_SECTIONS.map((sec) => {
          const list = anchors[sec.key];
          return (
            <div key={sec.key} className="rounded-xl border border-line bg-canvas/30 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span className="text-muted">{sec.icon}</span>
                {sec.title}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-faint">{sec.hint}</p>
              <ul className="mt-3 space-y-1">
                {list.map((item, idx) => (
                  <li key={idx} className="group flex items-start gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-good/70" />
                    <input
                      value={item}
                      onChange={(e) => setList(sec.key, list.map((x, i) => (i === idx ? e.target.value : x)))}
                      onBlur={(e) => !e.target.value.trim() && setList(sec.key, list.filter((_, i) => i !== idx))}
                      className="min-w-0 flex-1 bg-transparent py-0.5 text-sm outline-none"
                    />
                    <IconButton
                      label="Retirer"
                      className="h-6 w-6 opacity-100 hover:text-bad sm:opacity-0 sm:group-hover:opacity-100"
                      onClick={() => setList(sec.key, list.filter((_, i) => i !== idx))}
                    >
                      <X className="h-3 w-3" />
                    </IconButton>
                  </li>
                ))}
              </ul>
              <div className="mt-2">
                <AddLine placeholder={sec.placeholder} onAdd={(v) => setList(sec.key, [...list, v])} />
              </div>
              {sec.key === "rules" && missingSuggestions.length > 0 && (
                <div className="mt-3 border-t border-line pt-3">
                  <p className="mb-1.5 text-[11px] text-faint">Suggestions :</p>
                  <div className="flex flex-wrap gap-1.5">
                    {missingSuggestions.slice(0, 3).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setList("rules", [...anchors.rules, r])}
                        className="rounded-full border border-line px-2.5 py-1 text-left text-[11px] text-muted transition hover:border-line-strong hover:text-ink"
                      >
                        + {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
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
      title={isNew ? "Nouvelle étape" : "Modifier l'étape"}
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
        <Field label="Ce que tu veux avoir accompli" hint="optionnel">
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
      title="Projets perso"
      subtitle="Tes projets perso. 2 ou 3 actifs maximum : le reste attend son tour."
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

const IMPULSE_CATEGORIES: ImpulseCategory[] = ["Partir / déménager", "Travail", "Relation", "Achat important", "Autre"];

function SasCard() {
  const { data, addImpulseDecision, resolveImpulseDecision, deleteImpulseDecision } = useCockpit();
  const [now, setNow] = useState(0);
  const [form, setForm] = useState({ title: "", category: "Partir / déménager" as ImpulseCategory, amount: "", note: "" });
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
    setForm({ title: "", category: "Partir / déménager", amount: "", note: "" });
    setShowForm(false);
  };

  return (
    <Card
      id="sas"
      icon={<Hourglass className="h-4 w-4" />}
      title="Décisions à froid · 48 h"
      subtitle="Envie de tout plaquer, de partir, d'envoyer ce message ou d'acheter ce truc ? Note-le ici. Tu ne pourras trancher qu'après 48 h, à tête reposée."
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
            placeholder="Ex. : Tout quitter pour partir à l'étranger"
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
              placeholder="Montant € (optionnel)"
            />
          </div>
          <input
            className={inputClass}
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            placeholder="Pourquoi j'en ai envie maintenant ? Qu'est-ce que je ressens ?"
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
          text="La prochaine fois qu'une grosse envie te prend sous le coup de l'émotion, mets-la ici d'abord."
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
