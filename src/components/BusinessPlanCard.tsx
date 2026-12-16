"use client";

import React from "react";
import { Briefcase, ExternalLink, Rocket } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { formatCurrencyEUR, getDaysRemaining } from "@/lib/date";
import {
  applyBusinessPlan,
  BUSINESS_DECISION_DATE,
  BUSINESS_DECISION_THRESHOLD,
  BUSINESS_DOC_URL,
  BUSINESS_PLAN,
  isBusinessPlanApplied,
} from "@/lib/businessPlan";
import { Badge, Button, Card, ProgressBar } from "./ui";

export function BusinessPlanCard() {
  const { data, hydrated, todayKey, updateSettings, addProject } = useCockpit();
  const applied = isBusinessPlanApplied(data.settings);
  const mrr = data.settings.compass.commitments.find((c) => c.id === "biz-mrr")?.current_value ?? 0;
  const days = hydrated ? getDaysRemaining(BUSINESS_DECISION_DATE, todayKey) : null;
  const pct = (mrr / BUSINESS_DECISION_THRESHOLD) * 100;

  const integrate = () => {
    updateSettings((prev) => applyBusinessPlan(prev, todayKey));
    const exists = data.projects.some((p) => p.name === BUSINESS_PLAN.title);
    if (!exists) {
      addProject({
        name: BUSINESS_PLAN.title,
        description: `${BUSINESS_PLAN.sector} Promesse : ${BUSINESS_PLAN.promise}`,
        next_step: "Faire la vidéo démo de 60 secondes",
        deadline: BUSINESS_DECISION_DATE,
        status: "active",
      });
    }
  };

  return (
    <Card
      icon={<Briefcase className="h-4 w-4" />}
      title="Plan business"
      subtitle={BUSINESS_PLAN.cap}
      action={
        <a
          href={BUSINESS_DOC_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-muted transition hover:bg-white/[0.05] hover:text-ink"
        >
          Le plan complet <ExternalLink className="h-3.5 w-3.5" />
        </a>
      }
    >
      <div className="space-y-4">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
            <span className="text-muted">Revenu récurrent vs critère du 31 mars</span>
            <span className="tabular-nums text-ink">
              {formatCurrencyEUR(mrr)} / {formatCurrencyEUR(BUSINESS_DECISION_THRESHOLD)}
            </span>
          </div>
          <ProgressBar value={pct} tone={pct >= 100 ? "good" : "warn"} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {days !== null && (
              <Badge tone={days <= 14 ? "warn" : "neutral"}>
                {days > 0 ? `Décision dans ${days} j` : "Jour de décision passé"}
              </Badge>
            )}
            <Badge>{BUSINESS_PLAN.dailyContacts} contacts / jour</Badge>
          </div>
        </div>

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">Cible</dt>
            <dd className="text-ink">{BUSINESS_PLAN.sector}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Promesse</dt>
            <dd className="text-ink">{BUSINESS_PLAN.promise}</dd>
          </div>
        </dl>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-muted">
              <tr>
                <th className="py-1.5 pr-3 font-medium">Offre</th>
                <th className="py-1.5 pr-3 font-medium">3 premiers clients</th>
                <th className="py-1.5 font-medium">Prix normal</th>
              </tr>
            </thead>
            <tbody className="text-ink">
              {BUSINESS_PLAN.offers.map((o) => (
                <tr key={o.name} className="border-t border-line">
                  <td className="py-1.5 pr-3">{o.name}</td>
                  <td className="py-1.5 pr-3 tabular-nums">{o.first}</td>
                  <td className="py-1.5 tabular-nums">{o.normal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border border-line bg-canvas/30 p-3 text-xs leading-relaxed">
          <p className="font-medium text-ink">Le 31 mars, un seul critère : {formatCurrencyEUR(BUSINESS_DECISION_THRESHOLD)} récurrents par mois.</p>
          <p className="mt-1 text-muted">{BUSINESS_PLAN.decision.yes}</p>
          <p className="text-muted">{BUSINESS_PLAN.decision.no}</p>
        </div>

        {applied ? (
          <p className="text-xs text-muted">
            Intégré : étapes, engagements, habitude « Prospection » et règles ajoutés à ton cockpit.
          </p>
        ) : (
          <Button variant="good" onClick={integrate} disabled={!hydrated}>
            <Rocket className="h-4 w-4" /> Intégrer le plan à mon cockpit
          </Button>
        )}
      </div>
    </Card>
  );
}
