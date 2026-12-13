export type PlanStep = {
  id: string;
  label: string;
  done: boolean;
};

export type PhaseConfig = {
  id: string;
  name: string;
  subtitle: string;
  target_date: string; // YYYY-MM-DD
  /** Étapes concrètes de la phase (stockées dans le jsonb `phases`). */
  steps?: PlanStep[];
};

/** Repères personnels, relus quand ça ne va pas. */
export type Anchors = {
  /** Mes règles de vie (ex. : pas de grande décision sans 48 h). */
  rules: string[];
  /** Ce que je sais de moi (schémas, forces). */
  truths: string[];
  /** Les personnes que je peux appeler. */
  people: string[];
};

/** Un engagement chiffré : où j'en suis vs où je devrais être. */
export type Commitment = {
  id: string;
  label: string;
  unit: string; // "€", "km", "kg", "candidatures"…
  start_value: number;
  target_value: number;
  current_value: number;
  start_date: string; // YYYY-MM-DD
  deadline: string; // YYYY-MM-DD
  /** "savings" : la valeur suit automatiquement l'épargne de l'onglet Finances. */
  source: "manual" | "savings";
  /** "down" pour un objectif qui doit baisser (ex. poids). */
  direction: "up" | "down";
  history: Array<{ date: string; value: number }>;
  archived?: boolean;
};

export type JourneyKind = "depart" | "epreuve" | "declic" | "decision" | "victoire";

export type JourneyEvent = {
  id: string;
  date: string; // YYYY-MM-DD
  kind: JourneyKind;
  title: string;
  note: string;
};

/** Le cap : la mission, d'où je pars, où je vais. Stocké en jsonb `compass`. */
export type Compass = {
  mission_title: string;
  start_date: string; // "" = pas encore défini
  end_date: string;
  /** « Au dernier jour, j'ai réussi à… » */
  outcomes: string[];
  /** « Je suis quelqu'un… » */
  identity: string;
  /** Lettre écrite depuis le dernier jour de la mission. */
  letter: string;
  /** D'où je pars : photo honnête du point de départ. */
  origin: string;
  commitments: Commitment[];
  journey: JourneyEvent[];
};

export type FinanceMilestone = {
  id: string;
  label: string;
  target: number;
};

export type HabitDefinition = {
  id: string;
  label: string;
  archived?: boolean;
};

export type CockpitSettings = {
  active_phase_id: string;
  phases: PhaseConfig[];
  finance_initial_balance: number;
  finance_milestones: FinanceMilestone[];
  habits: HabitDefinition[];
  timer_default_minutes: number;
  /** "Mon pourquoi" : phrase affichée chaque jour pour garder le cap. */
  vision: string;
  anchors: Anchors;
  compass: Compass;
  updated_at: string;
};

export type ImpulseCategory =
  | "Partir / déménager"
  | "Travail"
  | "Relation"
  | "Achat important"
  | "Déménagement"
  | "Changement de cap"
  | "Autre";

export type ImpulseStatus = "pending" | "validated" | "abandoned";

export type ImpulseDecision = {
  id: string;
  title: string;
  category: ImpulseCategory;
  amount: number | null;
  created_at: string; // ISO
  unlock_at: string; // ISO (+48h)
  status: ImpulseStatus;
  resolved_at: string | null;
  note: string;
};

export type TransactionType = "income" | "expense";

export type FinanceTransaction = {
  id: string;
  date: string; // YYYY-MM-DD
  type: TransactionType;
  amount: number;
  category: string;
  note: string;
  created_at: string;
};

export type DailyLog = {
  date: string; // YYYY-MM-DD
  bedtime: string;
  sleep_hours: number | null;
  energy: number | null; // 1-10
  habits_completed: Record<string, boolean>;
  /** Intention du matin : la phrase qui guide la journée. */
  intention: string;
  action_cash: string;
  action_cash_done: boolean;
  project_block: string;
  project_block_done: boolean;
  project_block_minutes: number;
  deliverable: string;
  deliverable_done: boolean;
  mood: number | null; // 1-10
  clarity: number | null; // 1-10
  stress: number | null; // 1-10
  q_acted_for_self: boolean | null;
  q_contacted_loved_one: boolean | null;
  q_aligned_with_plan: boolean | null;
  /** Victoire du jour (même petite). */
  win: string;
  /** Une chose pour laquelle je suis reconnaissant. */
  gratitude: string;
  evening_note: string;
  updated_at: string;
};

export type ProjectStatus = "active" | "paused" | "completed";

export type ProjectItem = {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  progress: number; // 0-100
  next_step: string;
  deadline: string | null; // YYYY-MM-DD
  created_at: string;
  updated_at: string;
};

export type WeeklyReview = {
  week_key: string; // YYYY-Www
  adjustment: string;
  wins: string;
  lessons: string;
  rating: number | null; // 1-10
  updated_at: string;
};

export type CockpitData = {
  settings: CockpitSettings;
  impulse_decisions: ImpulseDecision[];
  transactions: FinanceTransaction[];
  daily_logs: Record<string, DailyLog>;
  projects: ProjectItem[];
  weekly_reviews: Record<string, WeeklyReview>;
};

export type SyncStatus = "local" | "syncing" | "synced" | "error" | "auth_required";

export type CockpitTab = "today" | "plan" | "finances" | "progress";
