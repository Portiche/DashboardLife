import type { Commitment, CockpitSettings, PhaseConfig } from "@/types/cockpit";
import { normalizeCommitment } from "./defaults";

/**
 * Plan business « Automatisation & contenu pour agences immobilières ».
 * Source : doc « Plan business automatisation » (déc. 2026).
 */

export const BUSINESS_DOC_URL = "https://claude.ai/artifact/B2xJLEWSWQNrDQZYing7Zw";

export const BUSINESS_DECISION_DATE = "2027-03-31";
export const BUSINESS_DECISION_THRESHOLD = 3000;

export const BUSINESS_PLAN = {
  title: "Agence automatisation & contenu immo",
  cap: "3 000 € récurrents/mois fin mars 2027, puis 10 000 €/mois fin 2027.",
  sector: "Agences immobilières (plan B : PME de transport et livraison).",
  promise: "Plus de mandats et moins de temps perdu.",
  offers: [
    { name: "Diagnostic (1 h)", first: "Gratuit", normal: "Gratuit, puis 250 €" },
    { name: "Mise en place", first: "800 – 1 500 €", normal: "2 000 – 5 000 €" },
    { name: "Abonnement mensuel", first: "150 €", normal: "300 – 800 €" },
  ],
  dailyContacts: 20,
  decision: {
    yes: "Oui : business à fond, Australie repoussée.",
    no: "Non : Australie avril 2027 – avril 2028, 1 ou 2 clients gardés à distance.",
  },
  quarters: [
    { label: "T1 2027", subs: 3, projects: 1, revenue: 1500 },
    { label: "T2 2027", subs: 6, projects: 1, revenue: 4000 },
    { label: "T3 2027", subs: 10, projects: 2, revenue: 8000 },
    { label: "T4 2027", subs: 15, projects: 2, revenue: 10000 },
  ],
} as const;

export const BUSINESS_RULES = [
  "Un seul projet : tous les autres attendent fin 2027.",
  "Sortir imparfait : une offre envoyée à 70 % vaut mieux qu'une offre parfaite jamais envoyée.",
  "20 contacts de prospection par jour ouvré, même sans envie.",
  "Pas de changement de cap avant 90 jours : la hype qui retombe n'est pas un signal d'arrêt.",
  "Mon avis d'abord, l'IA ensuite.",
  "Bilan chaque dimanche : euros encaissés, contacts envoyés, rendez-vous obtenus.",
];

export const BUSINESS_HABIT = { id: "prospection", label: "Prospection : 20 contacts" };

const step = (id: string, label: string) => ({ id, label, done: false });

export const BUSINESS_PHASES: PhaseConfig[] = [
  {
    id: "biz-1-cloture",
    name: "Décembre 2026 · Clôture",
    subtitle: "Finir le CDD, partir le 24, préparer l'offre",
    target_date: "2026-12-24",
    steps: [
      step("biz1-cdd", "Finir le CDD jusqu'au 24"),
      step("biz1-offre", "Écrire l'offre en une page (diagnostic, mise en place, abonnement)"),
      step("biz1-demo", "Préparer une première automatisation démo pour agence immo"),
    ],
  },
  {
    id: "biz-2-lancement",
    name: "Janv. – mars 2027 · Lancement",
    subtitle: "Chez les parents : démo, prospection, 3 premiers clients",
    target_date: BUSINESS_DECISION_DATE,
    steps: [
      step("biz2-video", "Vidéo démo de 60 secondes"),
      step("biz2-page", "Page qui présente l'offre"),
      step("biz2-tableau", "Tableau de suivi des prospects"),
      step("biz2-reseau", "Message au réseau : « tu connais une agence immo ? »"),
      step("biz2-c1", "Client 1 signé"),
      step("biz2-c2", "Client 2 signé"),
      step("biz2-c3", "Client 3 signé"),
      step("biz2-psy", "Premier rendez-vous psy"),
      step("biz2-statut", "Vérifier l'activité déclarée de la micro-entreprise"),
    ],
  },
  {
    id: "biz-3-decision",
    name: "Avril – déc. 2027 · Accélérer",
    subtitle: "Décision fin mars : 3 000 €/mois atteints ? Business à fond, sinon Australie",
    target_date: "2027-12-31",
    steps: [
      step("biz3-decision", "Décision du 31 mars (critère : 3 000 € récurrents/mois)"),
      step("biz3-6", "6 clients en abonnement"),
      step("biz3-10", "10 clients en abonnement"),
      step("biz3-15", "15 clients en abonnement · ~10 000 €/mois"),
    ],
  },
];

function commitment(c: Partial<Commitment>): Commitment {
  return normalizeCommitment(c);
}

export function businessCommitments(todayKey: string): Commitment[] {
  return [
    commitment({
      id: "biz-mrr",
      label: "Revenu récurrent mensuel",
      unit: "€",
      start_value: 0,
      target_value: BUSINESS_DECISION_THRESHOLD,
      current_value: 0,
      start_date: todayKey,
      deadline: BUSINESS_DECISION_DATE,
      source: "manual",
      direction: "up",
      quick_step: 0,
    }),
    commitment({
      id: "biz-clients",
      label: "Clients signés",
      unit: "clients",
      start_value: 0,
      target_value: 3,
      current_value: 0,
      start_date: todayKey,
      deadline: BUSINESS_DECISION_DATE,
      source: "manual",
      direction: "up",
      quick_step: 1,
    }),
    commitment({
      id: "biz-contacts",
      label: "Contacts de prospection",
      unit: "contacts",
      start_value: 0,
      target_value: 1200,
      current_value: 0,
      start_date: todayKey,
      deadline: BUSINESS_DECISION_DATE,
      source: "manual",
      direction: "up",
      quick_step: 20,
      habit_id: BUSINESS_HABIT.id,
    }),
  ];
}

export function isBusinessPlanApplied(settings: CockpitSettings): boolean {
  return settings.phases.some((p) => p.id === BUSINESS_PHASES[0].id);
}

/** Ajoute le plan sans rien écraser : chaque élément n'est ajouté que s'il manque. */
export function applyBusinessPlan(prev: CockpitSettings, todayKey: string): CockpitSettings {
  const phaseIds = new Set(prev.phases.map((p) => p.id));
  const habitIds = new Set(prev.habits.map((h) => h.id));
  const commitIds = new Set(prev.compass.commitments.map((c) => c.id));
  const rules = prev.anchors.rules;
  return {
    ...prev,
    phases: [...prev.phases, ...BUSINESS_PHASES.filter((p) => !phaseIds.has(p.id))],
    habits: habitIds.has(BUSINESS_HABIT.id) ? prev.habits : [...prev.habits, { ...BUSINESS_HABIT }],
    anchors: { ...prev.anchors, rules: [...rules, ...BUSINESS_RULES.filter((r) => !rules.includes(r))] },
    compass: {
      ...prev.compass,
      commitments: [
        ...prev.compass.commitments,
        ...businessCommitments(todayKey).filter((c) => !commitIds.has(c.id)),
      ],
    },
  };
}
