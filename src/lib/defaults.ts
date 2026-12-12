import type {
  Anchors,
  CockpitData,
  CockpitSettings,
  DailyLog,
  FinanceTransaction,
  ImpulseDecision,
  ProjectItem,
  WeeklyReview,
} from "@/types/cockpit";
import { addDays, getIsoWeekKey, toLocalDateKey } from "./date";

export function createDefaultSettings(referenceDateKey = "2026-01-01"): CockpitSettings {
  const today = referenceDateKey;
  return {
    active_phase_id: "phase-1",
    phases: [
      {
        id: "phase-1",
        name: "Souffler et stabiliser",
        subtitle: "Retrouver un rythme : sommeil, sport, entourage",
        target_date: addDays(today, 30),
        steps: [],
      },
      {
        id: "phase-2",
        name: "Construire",
        subtitle: "Un revenu stable et une épargne qui monte chaque mois",
        target_date: addDays(today, 120),
        steps: [],
      },
      {
        id: "phase-3",
        name: "Passer à l'action",
        subtitle: "Le projet qui compte vraiment, lancé pour de bon",
        target_date: addDays(today, 210),
        steps: [],
      },
    ],
    finance_initial_balance: 0,
    finance_milestones: [
      { id: "m1", label: "Palier 1 · Sécurité", target: 3000 },
      { id: "m2", label: "Palier 2 · Liberté", target: 6000 },
      { id: "m3", label: "Palier 3 · Cap 20k", target: 20000 },
    ],
    habits: [
      { id: "sport", label: "Sport / Mouvement" },
      { id: "no_alcohol", label: "Zéro alcool" },
      { id: "hydration_food", label: "Repas maison / hydratation" },
    ],
    timer_default_minutes: 45,
    vision: "",
    anchors: createDefaultAnchors(),
    updated_at: `${today}T00:00:00.000Z`,
  };
}

export const SUGGESTED_RULES = [
  "Aucune grande décision sans 48 h de recul.",
  "Pas de message important après deux verres.",
  "Fait > parfait : je sors des choses imparfaites.",
  "Quand ça ne va pas, j'appelle quelqu'un au lieu de m'isoler.",
  "Je choisis un lieu pour ce que j'y construis, pas pour ce que je fuis.",
];

export function createDefaultAnchors(): Anchors {
  return { rules: [], truths: [], people: [] };
}

export function normalizeAnchors(raw: unknown): Anchors {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Anchors>;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  return { rules: list(r.rules), truths: list(r.truths), people: list(r.people) };
}

export function createEmptyDailyLog(dateKey: string): DailyLog {
  return {
    date: dateKey,
    bedtime: "23:15",
    sleep_hours: null,
    energy: null,
    habits_completed: {},
    intention: "",
    action_cash: "",
    action_cash_done: false,
    project_block: "",
    project_block_done: false,
    project_block_minutes: 0,
    deliverable: "",
    deliverable_done: false,
    mood: null,
    clarity: null,
    stress: null,
    q_acted_for_self: null,
    q_contacted_loved_one: null,
    q_aligned_with_plan: null,
    win: "",
    gratitude: "",
    evening_note: "",
    updated_at: `${dateKey}T00:00:00.000Z`,
  };
}

/* ---------- Normalisation (anciennes sauvegardes / colonnes manquantes) ---------- */

export function normalizeDailyLog(raw: Partial<DailyLog> & { date: string }): DailyLog {
  const base = createEmptyDailyLog(raw.date);
  const out = { ...base } as Record<string, unknown>;
  for (const key of Object.keys(base) as Array<keyof DailyLog>) {
    const v = raw[key];
    if (v !== undefined && v !== null) out[key] = v;
    else if (v === null && base[key] === null) out[key] = null;
  }
  return out as DailyLog;
}

export function normalizeProject(raw: Partial<ProjectItem> & { id: string }): ProjectItem {
  const nowIso = new Date().toISOString();
  return {
    id: raw.id,
    name: raw.name ?? "Projet",
    description: raw.description ?? "",
    status: raw.status ?? "active",
    progress: Number(raw.progress ?? 0),
    next_step: raw.next_step ?? "",
    deadline: raw.deadline || null,
    created_at: raw.created_at ?? nowIso,
    updated_at: raw.updated_at ?? nowIso,
  };
}

export function normalizeWeeklyReview(
  raw: Partial<WeeklyReview> & { week_key: string }
): WeeklyReview {
  return {
    week_key: raw.week_key,
    adjustment: raw.adjustment ?? "",
    wins: raw.wins ?? "",
    lessons: raw.lessons ?? "",
    rating: raw.rating !== undefined && raw.rating !== null ? Number(raw.rating) : null,
    updated_at: raw.updated_at ?? new Date().toISOString(),
  };
}

export function normalizeCockpitData(
  parsed: Partial<CockpitData> | null | undefined,
  referenceDateKey: string
): CockpitData {
  const base = createEmptyCockpitData(referenceDateKey);
  if (!parsed || typeof parsed !== "object") return base;

  const daily_logs: Record<string, DailyLog> = {};
  if (parsed.daily_logs && typeof parsed.daily_logs === "object") {
    for (const [date, log] of Object.entries(parsed.daily_logs)) {
      if (log) daily_logs[date] = normalizeDailyLog({ ...log, date });
    }
  }

  const weekly_reviews: Record<string, WeeklyReview> = {};
  if (parsed.weekly_reviews && typeof parsed.weekly_reviews === "object") {
    for (const [week_key, w] of Object.entries(parsed.weekly_reviews)) {
      if (w) weekly_reviews[week_key] = normalizeWeeklyReview({ ...w, week_key });
    }
  }

  return {
    settings: {
      ...base.settings,
      ...(parsed.settings ?? {}),
      anchors: normalizeAnchors(parsed.settings?.anchors),
    },
    impulse_decisions: Array.isArray(parsed.impulse_decisions) ? parsed.impulse_decisions : [],
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    daily_logs,
    projects: Array.isArray(parsed.projects) ? parsed.projects.map(normalizeProject) : [],
    weekly_reviews,
  };
}

export function createEmptyCockpitData(referenceDateKey = "2026-01-01"): CockpitData {
  return {
    settings: createDefaultSettings(referenceDateKey),
    impulse_decisions: [],
    transactions: [],
    daily_logs: {},
    projects: [],
    weekly_reviews: {},
  };
}

function deterministicScore(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function generateDemoData(): CockpitData {
  const now = new Date();
  const today = toLocalDateKey(now);
  const settings = createDefaultSettings(today);
  settings.active_phase_id = "phase-2";
  settings.finance_initial_balance = 1450;
  settings.vision =
    "Construire une vie libre et stable : 20 k€ de côté, une activité qui tourne, et un corps en forme.";
  settings.anchors = {
    rules: SUGGESTED_RULES.slice(0, 4),
    truths: [
      "Je me sens bien quand j'arrive quelque part de nouveau et que je rencontre du monde.",
      "J'attends souvent le « bon moment » : décider vite me réussit mieux.",
    ],
    people: ["Maman", "Mon frère", "Un ami proche"],
  };
  settings.phases[0].steps = [
    { id: "s1", label: "Dormir à heures fixes", done: true },
    { id: "s2", label: "Prendre rendez-vous avec un psy", done: false },
    { id: "s3", label: "Reprendre le sport 3 fois par semaine", done: false },
  ];
  settings.phases[1].steps = [
    { id: "s4", label: "Trouver un job stable", done: false },
    { id: "s5", label: "Atteindre 3 000 € d'épargne", done: false },
  ];

  // 1. Impulse decisions (1 locked in 48h cooling, 1 unlocked ready to resolve)
  const lockedCreated = new Date(now.getTime() - 14 * 3600 * 1000); // 14h ago -> 34h left
  const unlockedCreated = new Date(now.getTime() - 56 * 3600 * 1000); // 56h ago -> unlocked

  const impulse_decisions: ImpulseDecision[] = [
    {
      id: crypto.randomUUID(),
      title: "Changer d'ordinateur portable pour un modèle M4 Max",
      category: "Achat important",
      amount: 2890,
      created_at: lockedCreated.toISOString(),
      unlock_at: new Date(lockedCreated.getTime() + 48 * 3600 * 1000).toISOString(),
      status: "pending",
      resolved_at: null,
      note: "Mon machine actuelle tourne très bien. Attendre la fin des 48h à tête froide.",
    },
    {
      id: crypto.randomUUID(),
      title: "Prendre un studio plus grand avant la fin du palier 6k",
      category: "Déménagement",
      amount: 1200,
      created_at: unlockedCreated.toISOString(),
      unlock_at: new Date(unlockedCreated.getTime() + 48 * 3600 * 1000).toISOString(),
      status: "pending",
      resolved_at: null,
      note: "Délai écoulé : vérifier si cela sert vraiment la Phase 2.",
    },
  ];

  // 2. Finance transactions over the last 10 weeks
  const transactions: FinanceTransaction[] = [];
  const sampleMovements: Array<{
    daysAgo: number;
    type: "income" | "expense";
    amount: number;
    category: string;
    note: string;
  }> = [
    { daysAgo: 68, type: "income", amount: 2200, category: "Salaire", note: "Salaire mensuel net" },
    { daysAgo: 65, type: "expense", amount: 780, category: "Loyer", note: "Loyer + charges" },
    { daysAgo: 60, type: "expense", amount: 240, category: "Courses", note: "Courses semaine" },
    { daysAgo: 52, type: "income", amount: 850, category: "Mission", note: "Audit client PME" },
    { daysAgo: 46, type: "expense", amount: 180, category: "Transport", note: "Navigo + train" },
    { daysAgo: 38, type: "income", amount: 2200, category: "Salaire", note: "Salaire mensuel net" },
    { daysAgo: 36, type: "expense", amount: 780, category: "Loyer", note: "Loyer + charges" },
    { daysAgo: 31, type: "expense", amount: 215, category: "Courses", note: "Alimentation maison" },
    { daysAgo: 24, type: "income", amount: 1150, category: "Freelance", note: "Refonte landing page" },
    { daysAgo: 19, type: "expense", amount: 140, category: "Loisirs", note: "Resto & sport" },
    { daysAgo: 12, type: "income", amount: 2200, category: "Salaire", note: "Salaire mensuel net" },
    { daysAgo: 10, type: "expense", amount: 780, category: "Loyer", note: "Loyer + charges" },
    { daysAgo: 6, type: "income", amount: 640, category: "Mission", note: "Accompagnement sprint" },
    { daysAgo: 4, type: "expense", amount: 165, category: "Courses", note: "Marché & batch cooking" },
    { daysAgo: 1, type: "expense", amount: 48, category: "Transport", note: "Carburant / trajets" },
  ];

  for (const m of sampleMovements) {
    const dateKey = addDays(today, -m.daysAgo);
    transactions.push({
      id: crypto.randomUUID(),
      date: dateKey,
      type: m.type,
      amount: m.amount,
      category: m.category,
      note: m.note,
      created_at: new Date(now.getTime() - m.daysAgo * 86400000).toISOString(),
    });
  }

  // 3. Daily logs for the past 90 days (heatmap + charts + streaks)
  const daily_logs: Record<string, DailyLog> = {};
  const cashActions = [
    "Relancer 2 prospects chauds par message court",
    "Envoyer facture mission + vérifier encaissement",
    "Finaliser devis automatisation pour client B2B",
    "Mettre en ligne offre d'audit express 48h",
    "Call de qualification 20 min avec lead inbound",
  ];
  const blockActions = [
    "Structurer pipeline client & page de vente",
    "Automatiser tableau de suivi trésorerie",
    "Rédiger séquence onboarding client v1",
    "Déployer prototype MVP sans fioritures",
  ];
  const deliverables = [
    "Proposition PDF envoyée avant 17h",
    "Script d'export déployé et testé",
    "2 messages de suivi envoyés",
    "Note de cadrage v1 livrée",
  ];
  const intentions = [
    "Une chose à la fois, jusqu'au bout.",
    "Calme, focus, exécution.",
    "Fait > parfait.",
    "Je tiens mes engagements envers moi-même.",
  ];
  const wins = [
    "Livrable envoyé avant midi",
    "Séance de sport malgré la fatigue",
    "Zéro dépense inutile",
    "Appel client qui s'est très bien passé",
    "Couché avant 23h",
  ];
  const gratitudes = [
    "Un bon repas avec un ami",
    "Le soleil ce matin",
    "Ma santé",
    "Un message de ma famille",
  ];
  const notes = [
    "Journée sobre et efficace. L'énergie est remontée après la séance de sport.",
    "Un peu de dispersion en fin d'après-midi, mais le livrable est sorti.",
    "Sommeil court hier soir, coucher plus tôt ce soir sans écran.",
    "Bon alignement global. Zéro achat impulsif malgré la fatigue.",
    "Appel rapide avec un proche qui a fait du bien au moral.",
  ];

  for (let i = 89; i >= 0; i--) {
    const dateKey = addDays(today, -i);
    const r1 = deterministicScore(i + 1);
    const r2 = deterministicScore(i * 3 + 7);
    const r3 = deterministicScore(i * 5 + 13);

    const sleepHours = Number((6.0 + r1 * 2.3).toFixed(1));
    const energy = Math.min(10, Math.max(4, Math.round(sleepHours + (r2 - 0.3) * 2.5)));
    const mood = Math.min(10, Math.max(4, Math.round(sleepHours * 0.9 + r3 * 2.6)));
    const clarity = Math.min(10, Math.max(4, Math.round(5 + r2 * 4.5)));
    const stress = Math.min(9, Math.max(2, Math.round(7.5 - r1 * 4.5)));

    // Keep strong recent streak for last 6 days
    const isRecentStreak = i <= 5 && i >= 1;
    const sportDone = isRecentStreak ? true : r1 > 0.32;
    const noAlcoholDone = isRecentStreak ? true : r2 > 0.18;
    const foodDone = isRecentStreak ? true : r3 > 0.28;

    const cashDone = i === 0 ? true : r2 > 0.25;
    const blockDone = i === 0 ? false : r1 > 0.35;
    const delivDone = i === 0 ? false : r3 > 0.3;

    const bedHour = sleepHours >= 7.5 ? "22" : "23";
    const bedMin = r1 > 0.5 ? "30" : "45";

    daily_logs[dateKey] = {
      date: dateKey,
      bedtime: `${bedHour}:${bedMin}`,
      sleep_hours: sleepHours,
      energy,
      habits_completed: {
        sport: sportDone,
        no_alcohol: noAlcoholDone,
        hydration_food: foodDone,
      },
      intention: i <= 20 ? intentions[i % intentions.length] : "",
      action_cash: cashActions[i % cashActions.length],
      action_cash_done: cashDone,
      project_block: blockActions[i % blockActions.length],
      project_block_done: blockDone,
      project_block_minutes: blockDone ? 45 : 0,
      deliverable: deliverables[i % deliverables.length],
      deliverable_done: delivDone,
      mood,
      clarity,
      stress,
      q_acted_for_self: r1 > 0.25,
      q_contacted_loved_one: r2 > 0.45,
      q_aligned_with_plan: r3 > 0.3,
      win: i >= 1 && i <= 30 ? wins[i % wins.length] : "",
      gratitude: i >= 1 && i <= 30 ? gratitudes[i % gratitudes.length] : "",
      evening_note: i >= 1 && i <= 14 ? notes[i % notes.length] : "",
      updated_at: new Date(now.getTime() - i * 86400000).toISOString(),
    };
  }

  // 4. Projects (2 active + 1 paused)
  const projects: ProjectItem[] = [
    {
      id: crypto.randomUUID(),
      name: "Offre Conseil & Automatisation",
      description: "Générer du cashflow récurrent avant le départ (objectif 2 clients/mois).",
      status: "active",
      progress: 70,
      next_step: "Boucler la page offre + relancer 3 anciens contacts",
      deadline: addDays(today, 21),
      created_at: new Date(now.getTime() - 25 * 86400000).toISOString(),
      updated_at: now.toISOString(),
    },
    {
      id: crypto.randomUUID(),
      name: "Dossier Transition & Logistique",
      description: "Clôturer les contrats en cours, trier les affaires et préparer le budget.",
      status: "active",
      progress: 45,
      next_step: "Résilier abonnements inutiles et valider assurance",
      deadline: addDays(today, 9),
      created_at: new Date(now.getTime() - 18 * 86400000).toISOString(),
      updated_at: now.toISOString(),
    },
    {
      id: crypto.randomUUID(),
      name: "Refonte Portfolio Minimaliste",
      description: "En pause tant que les 2 projets prioritaires ne sont pas à 80 %.",
      status: "paused",
      progress: 20,
      next_step: "Sélectionner 3 études de cas uniquement",
      deadline: null,
      created_at: new Date(now.getTime() - 40 * 86400000).toISOString(),
      updated_at: now.toISOString(),
    },
  ];

  // 5. Weekly review for current week
  const lastWeekKey = getIsoWeekKey(new Date(now.getTime() - 7 * 86400000));
  const weekly_reviews: Record<string, WeeklyReview> = {
    [lastWeekKey]: {
      week_key: lastWeekKey,
      adjustment: "Couper les écrans à 22h45 pour gagner 45 min de sommeil et tenir le bloc projet du matin.",
      wins: "2 missions signées, 5/7 jours de sport.",
      lessons: "Quand je saute le bloc du matin, la journée part en vrille.",
      rating: 7,
      updated_at: now.toISOString(),
    },
  };

  return {
    settings,
    impulse_decisions,
    transactions,
    daily_logs,
    projects,
    weekly_reviews,
  };
}
