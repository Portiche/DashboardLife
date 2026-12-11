"use client";

import React, { useState } from "react";
import {
  BookOpen,
  Brain,
  Check,
  Copy,
  Download,
} from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { formatJournalMarkdownExport } from "@/lib/analytics";
import { formatFullDateFr } from "@/lib/date";
import type { DailyLog } from "@/types/cockpit";

type SliderKey = "mood" | "clarity" | "stress";

const SLIDERS: Array<{
  key: SliderKey;
  label: string;
  accentClass: string;
  lowHint: string;
  highHint: string;
}> = [
  {
    key: "mood",
    label: "Moral",
    accentClass: "text-emerald-400",
    lowHint: "Bas",
    highHint: "Solide",
  },
  {
    key: "clarity",
    label: "Clarté mentale",
    accentClass: "text-sky-400",
    lowHint: "Brouillard",
    highHint: "Limide",
  },
  {
    key: "stress",
    label: "Stress",
    accentClass: "text-amber-400",
    lowHint: "Calme",
    highHint: "Sous tension",
  },
];

type QuestionKey =
  | "q_acted_for_self"
  | "q_contacted_loved_one"
  | "q_aligned_with_plan";

const QUESTIONS: Array<{ key: QuestionKey; label: string }> = [
  {
    key: "q_acted_for_self",
    label:
      "Ai-je agi pour moi aujourd'hui (plutôt que par réaction ou pour faire plaisir) ?",
  },
  {
    key: "q_contacted_loved_one",
    label: "Ai-je pris des nouvelles d'un proche ou d'un ami aujourd'hui ?",
  },
  {
    key: "q_aligned_with_plan",
    label: "Suis-je resté aligné avec mon plan ?",
  },
];

export function EveningJournal() {
  const { data, selectedDate, currentLog, updateDailyLog } = useCockpit();
  const [copied, setCopied] = useState(false);

  const activePhase = data.settings.phases.find(
    (p) => p.id === data.settings.active_phase_id
  );

  const handleCopyMarkdown = async () => {
    const md = formatJournalMarkdownExport(
      currentLog,
      data.settings.habits,
      activePhase?.name
    );
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleDownloadMarkdown = () => {
    const md = formatJournalMarkdownExport(
      currentLog,
      data.settings.habits,
      activePhase?.name
    );
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bilan-cockpit-${selectedDate}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const setSlider = (key: SliderKey, val: number) => {
    updateDailyLog(selectedDate, (prev: DailyLog) => ({ ...prev, [key]: val }));
  };

  const setQuestion = (key: QuestionKey, val: boolean) => {
    updateDailyLog(selectedDate, (prev: DailyLog) => ({
      ...prev,
      [key]: prev[key] === val ? null : val,
    }));
  };

  return (
    <section className="rounded-2xl border border-[#1E2638] bg-[#121722] p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
            <Brain className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Journal de Bord & Radar Mental
            </h2>
            <p className="text-xs capitalize text-[#8B9BB4]">
              Check-in du soir · {formatFullDateFr(selectedDate)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyMarkdown()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E2638] bg-[#0B0E14] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/40 hover:text-cyan-300"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copié</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Exporter le bilan (Markdown)</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            title="Télécharger le bilan (.md)"
            className="inline-flex items-center justify-center rounded-lg border border-[#1E2638] bg-[#0B0E14] p-1.5 text-[#8B9BB4] transition hover:border-cyan-500/40 hover:text-cyan-300"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3 Sliders (1-10) */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {SLIDERS.map((s) => {
          const val = currentLog[s.key];
          return (
            <div
              key={s.key}
              className="rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3.5"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">{s.label}</span>
                <span className={`font-mono text-base font-bold ${s.accentClass}`}>
                  {val !== null ? `${val}/10` : "—"}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                step={1}
                value={val ?? 5}
                onChange={(e) => setSlider(s.key, Number(e.target.value))}
                className="cockpit-range w-full"
              />
              <div className="mt-1.5 flex justify-between text-[10px] text-[#8B9BB4]">
                <span>1 · {s.lowHint}</span>
                <span>10 · {s.highHint}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 3 Quick Yes/No Questions + Evening Note */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-6">
          {QUESTIONS.map((q) => {
            const ans = currentLog[q.key];
            return (
              <div
                key={q.key}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3 sm:flex-row sm:items-center"
              >
                <p className="text-xs font-medium leading-relaxed text-slate-200 sm:text-[13px]">
                  {q.label}
                </p>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setQuestion(q.key, true)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      ans === true
                        ? "bg-emerald-500 text-[#0B0E14]"
                        : "border border-[#1E2638] bg-[#121722] text-[#8B9BB4] hover:border-emerald-500/40 hover:text-slate-100"
                    }`}
                  >
                    Oui
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuestion(q.key, false)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      ans === false
                        ? "bg-rose-500/90 text-white"
                        : "border border-[#1E2638] bg-[#121722] text-[#8B9BB4] hover:border-rose-500/40 hover:text-slate-100"
                    }`}
                  >
                    Non
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col rounded-xl border border-[#1E2638] bg-[#0B0E14] p-3.5 lg:col-span-6">
          <label className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#8B9BB4]">
            <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
            Note courte du soir
          </label>
          <textarea
            rows={5}
            value={currentLog.evening_note}
            onChange={(e) =>
              updateDailyLog(selectedDate, (prev) => ({
                ...prev,
                evening_note: e.target.value,
              }))
            }
            placeholder="3 lignes suffisent : ce qui a marché, ce qui m'a freiné, comment je me sens ce soir..."
            className="w-full flex-1 resize-none rounded-lg border border-[#1E2638] bg-[#121722] px-3 py-2.5 text-sm leading-relaxed text-slate-100 placeholder-[#8B9BB4]/50 outline-none focus:border-cyan-500/60"
          />
        </div>
      </div>
    </section>
  );
}
