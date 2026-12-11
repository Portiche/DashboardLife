"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  Check,
  Clock,
  FolderKanban,
  Layers,
  PackageCheck,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import type { ProjectStatus } from "@/types/cockpit";

const STATUS_LABELS: Record<ProjectStatus, string> = {
  active: "Actif",
  paused: "En pause",
  completed: "Terminé",
};

export function ProjectsExecution() {
  const {
    data,
    selectedDate,
    currentLog,
    updateDailyLog,
    addProject,
    updateProject,
    deleteProject,
  } = useCockpit();

  // Integrated Focus Timer state
  const defaultMinutes = data.settings.timer_default_minutes || 45;
  const [durationMin, setDurationMin] = useState<number>(defaultMinutes);
  const [secondsLeft, setSecondsLeft] = useState<number>(defaultMinutes * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Project creation form
  const [showAddProject, setShowAddProject] = useState(false);
  const [projName, setProjName] = useState("");
  const [projDesc, setProjDesc] = useState("");
  const [projNext, setProjNext] = useState("");
  const [limitNotice, setLimitNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          updateDailyLog(selectedDate, (log) => ({
            ...log,
            project_block_done: true,
            project_block_minutes: log.project_block_minutes + durationMin,
          }));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, durationMin, selectedDate, updateDailyLog]);

  const handleSelectDuration = (mins: number) => {
    setTimerRunning(false);
    setDurationMin(mins);
    setSecondsLeft(mins * 60);
  };

  const handleResetTimer = () => {
    setTimerRunning(false);
    setSecondsLeft(durationMin * 60);
  };

  const handleCompleteSessionNow = () => {
    const elapsedMin = Math.max(1, Math.round((durationMin * 60 - secondsLeft) / 60) || durationMin);
    setTimerRunning(false);
    setSecondsLeft(durationMin * 60);
    updateDailyLog(selectedDate, (log) => ({
      ...log,
      project_block_done: true,
      project_block_minutes: log.project_block_minutes + elapsedMin,
    }));
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  const activeProjects = useMemo(
    () => data.projects.filter((p) => p.status === "active"),
    [data.projects]
  );
  const otherProjects = useMemo(
    () => data.projects.filter((p) => p.status !== "active"),
    [data.projects]
  );

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim()) return;
    const willBePaused = activeProjects.length >= 2;
    addProject({
      name: projName,
      description: projDesc,
      next_step: projNext,
      status: willBePaused ? "paused" : "active",
    });
    if (willBePaused) {
      setLimitNotice(
        "Limite de 2 projets actifs atteinte : ce nouveau projet a été enregistré « En pause » pour éviter l'éparpillement."
      );
    } else {
      setLimitNotice(null);
    }
    setProjName("");
    setProjDesc("");
    setProjNext("");
    setShowAddProject(false);
  };

  const handleStatusChange = (id: string, nextStatus: ProjectStatus) => {
    if (nextStatus === "active" && activeProjects.length >= 2) {
      setLimitNotice(
        "2 projets actifs maximum en simultané. Mettez d'abord un projet actif en pause ou terminez-le."
      );
      return;
    }
    setLimitNotice(null);
    updateProject(id, (p) => ({
      ...p,
      status: nextStatus,
      progress: nextStatus === "completed" ? 100 : p.progress,
    }));
  };

  const ruleCount =
    (currentLog.action_cash_done ? 1 : 0) +
    (currentLog.project_block_done ? 1 : 0) +
    (currentLog.deliverable_done ? 1 : 0);

  return (
    <section className="rounded-2xl border border-[#1E2638] bg-[#121722] p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
            <Layers className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Projets & Exécution (Anti-perfectionnisme)
            </h2>
            <p className="text-xs text-[#8B9BB4]">
              Règle quotidienne 1-1-1 & focus strict sur 2 projets actifs
            </p>
          </div>
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 font-mono text-xs font-semibold ${
            ruleCount === 3
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
              : "border-sky-500/30 bg-sky-500/10 text-sky-300"
          }`}
        >
          1-1-1 : {ruleCount} / 3
        </span>
      </div>

      {/* Daily 1-1-1 Rule */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {/* 1. Action Cash */}
        <div
          className={`rounded-xl border p-3.5 transition ${
            currentLog.action_cash_done
              ? "border-emerald-500/40 bg-emerald-500/5"
              : "border-[#1E2638] bg-[#0B0E14]"
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <Banknote className="h-3.5 w-3.5" />
              1. Action Cash
            </span>
            <button
              type="button"
              onClick={() =>
                updateDailyLog(selectedDate, (prev) => ({
                  ...prev,
                  action_cash_done: !prev.action_cash_done,
                }))
              }
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                currentLog.action_cash_done
                  ? "bg-emerald-500 text-[#0B0E14]"
                  : "border border-[#1E2638] bg-[#121722] text-[#8B9BB4] hover:border-emerald-500/40 hover:text-slate-100"
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              {currentLog.action_cash_done ? "Fait" : "Valider"}
            </button>
          </div>
          <textarea
            rows={2}
            value={currentLog.action_cash}
            onChange={(e) =>
              updateDailyLog(selectedDate, (prev) => ({
                ...prev,
                action_cash: e.target.value,
              }))
            }
            placeholder="Ce qui génère ou sécurise du revenu aujourd'hui..."
            className="w-full resize-none rounded-lg border border-[#1E2638] bg-[#121722] px-3 py-2 text-sm text-slate-100 placeholder-[#8B9BB4]/50 outline-none focus:border-emerald-500/60"
          />
        </div>

        {/* 2. Bloc Projet + Minuteur */}
        <div
          className={`rounded-xl border p-3.5 transition ${
            currentLog.project_block_done
              ? "border-sky-500/40 bg-sky-500/5"
              : "border-[#1E2638] bg-[#0B0E14]"
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-400">
              <Clock className="h-3.5 w-3.5" />
              2. Bloc Projet ({currentLog.project_block_minutes}m)
            </span>
            <button
              type="button"
              onClick={() =>
                updateDailyLog(selectedDate, (prev) => ({
                  ...prev,
                  project_block_done: !prev.project_block_done,
                }))
              }
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                currentLog.project_block_done
                  ? "bg-sky-500 text-[#0B0E14]"
                  : "border border-[#1E2638] bg-[#121722] text-[#8B9BB4] hover:border-sky-500/40 hover:text-slate-100"
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              {currentLog.project_block_done ? "Fait" : "Valider"}
            </button>
          </div>

          <input
            type="text"
            value={currentLog.project_block}
            onChange={(e) =>
              updateDailyLog(selectedDate, (prev) => ({
                ...prev,
                project_block: e.target.value,
              }))
            }
            placeholder="Session ciblée (ex: Structurer offre)..."
            className="w-full rounded-lg border border-[#1E2638] bg-[#121722] px-3 py-2 text-sm text-slate-100 placeholder-[#8B9BB4]/50 outline-none focus:border-sky-500/60"
          />

          {/* Focus Timer */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E2638] bg-[#121722] px-2.5 py-1.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-bold text-sky-300">
                {mm}:{ss}
              </span>
              <div className="flex gap-1">
                {[25, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleSelectDuration(m)}
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      durationMin === m
                        ? "bg-sky-500/20 text-sky-300"
                        : "text-[#8B9BB4] hover:text-slate-200"
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-sky-500/20 text-sky-300 hover:bg-sky-500/30"
                title={timerRunning ? "Pause" : "Démarrer"}
              >
                {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleResetTimer}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#1E2638] text-[#8B9BB4] hover:text-slate-200"
                title="Réinitialiser"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleCompleteSessionNow}
                className="rounded-md bg-emerald-500/15 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25"
                title="Clôturer et enregistrer les minutes"
              >
                +Log
              </button>
            </div>
          </div>
        </div>

        {/* 3. Livrable Fait > Parfait */}
        <div
          className={`rounded-xl border p-3.5 transition ${
            currentLog.deliverable_done
              ? "border-cyan-500/40 bg-cyan-500/5"
              : "border-[#1E2638] bg-[#0B0E14]"
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-400">
              <PackageCheck className="h-3.5 w-3.5" />
              3. Livrable « Fait &gt; Parfait »
            </span>
            <button
              type="button"
              onClick={() =>
                updateDailyLog(selectedDate, (prev) => ({
                  ...prev,
                  deliverable_done: !prev.deliverable_done,
                }))
              }
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                currentLog.deliverable_done
                  ? "bg-cyan-500 text-[#0B0E14]"
                  : "border border-[#1E2638] bg-[#121722] text-[#8B9BB4] hover:border-cyan-500/40 hover:text-slate-100"
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              {currentLog.deliverable_done ? "Sorti" : "Valider"}
            </button>
          </div>
          <textarea
            rows={2}
            value={currentLog.deliverable}
            onChange={(e) =>
              updateDailyLog(selectedDate, (prev) => ({
                ...prev,
                deliverable: e.target.value,
              }))
            }
            placeholder="1 tâche concrète finalisée et sortie aujourd'hui..."
            className="w-full resize-none rounded-lg border border-[#1E2638] bg-[#121722] px-3 py-2 text-sm text-slate-100 placeholder-[#8B9BB4]/50 outline-none focus:border-cyan-500/60"
          />
        </div>
      </div>

      {/* Active Projects (Visual Limit of 2) */}
      <div className="mt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              Projets en focus ({activeProjects.length} / 2 actifs max)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowAddProject((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#1E2638] bg-[#0B0E14] px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-500/40"
          >
            <Plus className="h-3.5 w-3.5" />
            Nouveau projet
          </button>
        </div>

        {limitNotice && (
          <div className="mb-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {limitNotice}
          </div>
        )}

        {showAddProject && (
          <form
            onSubmit={handleCreateProject}
            className="mb-3 rounded-xl border border-sky-500/30 bg-[#0B0E14] p-3.5"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                placeholder="Nom du projet..."
                className="rounded-lg border border-[#1E2638] bg-[#121722] px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500/60"
              />
              <input
                type="text"
                value={projNext}
                onChange={(e) => setProjNext(e.target.value)}
                placeholder="Prochaine action concrète..."
                className="rounded-lg border border-[#1E2638] bg-[#121722] px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500/60"
              />
            </div>
            <input
              type="text"
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
              placeholder="Objectif / critère de fin..."
              className="mt-2 w-full rounded-lg border border-[#1E2638] bg-[#121722] px-3 py-2 text-xs text-slate-200 outline-none focus:border-sky-500/60"
            />
            <div className="mt-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddProject(false)}
                className="rounded-lg px-3 py-1.5 text-xs text-[#8B9BB4] hover:text-slate-200"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-[#0B0E14] hover:bg-sky-400"
              >
                Créer le projet
              </button>
            </div>
          </form>
        )}

        {/* 2 Featured Active Project Slots */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {activeProjects.slice(0, 2).map((proj) => (
            <div
              key={proj.id}
              className="rounded-xl border border-sky-500/30 bg-[#0B0E14] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-sky-400" />
                    <h4 className="truncate text-sm font-semibold text-slate-100">
                      {proj.name}
                    </h4>
                  </div>
                  {proj.description && (
                    <p className="mt-1 text-xs text-[#8B9BB4]">{proj.description}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <select
                    value={proj.status}
                    onChange={(e) =>
                      handleStatusChange(proj.id, e.target.value as ProjectStatus)
                    }
                    className="rounded-md border border-[#1E2638] bg-[#121722] px-2 py-1 text-[11px] font-medium text-sky-300 outline-none"
                  >
                    {(Object.keys(STATUS_LABELS) as ProjectStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteProject(proj.id)}
                    className="rounded p-1 text-[#8B9BB4] hover:text-rose-400"
                    title="Supprimer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-[#8B9BB4]">Avancement</span>
                  <span className="font-mono font-semibold text-sky-300">
                    {proj.progress} %
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={proj.progress}
                  onChange={(e) =>
                    updateProject(proj.id, (p) => ({
                      ...p,
                      progress: Number(e.target.value),
                    }))
                  }
                  className="cockpit-range w-full"
                />
              </div>

              <div className="mt-3">
                <label className="text-[11px] text-[#8B9BB4]">Prochaine action</label>
                <input
                  type="text"
                  value={proj.next_step}
                  onChange={(e) =>
                    updateProject(proj.id, (p) => ({
                      ...p,
                      next_step: e.target.value,
                    }))
                  }
                  placeholder="Prochaine micro-étape..."
                  className="mt-1 w-full rounded-lg border border-[#1E2638] bg-[#121722] px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-sky-500/60"
                />
              </div>
            </div>
          ))}

          {activeProjects.length === 0 && (
            <div className="col-span-full rounded-xl border border-dashed border-[#1E2638] bg-[#0B0E14]/50 p-6 text-center text-xs text-[#8B9BB4]">
              Aucun projet actif. Créez jusqu&apos;à 2 projets prioritaires maximum.
            </div>
          )}
        </div>

        {/* Paused / Completed Backlog */}
        {otherProjects.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#8B9BB4]">
              En pause / Terminés ({otherProjects.length})
            </p>
            {otherProjects.map((proj) => (
              <div
                key={proj.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E2638] bg-[#0B0E14] px-3 py-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      proj.status === "completed"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-[#1E2638] text-[#8B9BB4]"
                    }`}
                  >
                    {STATUS_LABELS[proj.status]}
                  </span>
                  <span className="truncate font-medium text-slate-200">{proj.name}</span>
                  <span className="font-mono text-[#8B9BB4]">{proj.progress}%</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    value={proj.status}
                    onChange={(e) =>
                      handleStatusChange(proj.id, e.target.value as ProjectStatus)
                    }
                    className="rounded border border-[#1E2638] bg-[#121722] px-2 py-0.5 text-[11px] text-slate-200 outline-none"
                  >
                    {(Object.keys(STATUS_LABELS) as ProjectStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteProject(proj.id)}
                    className="rounded p-1 text-[#8B9BB4] hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
