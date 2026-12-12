export type PhaseConfig = {
  id: string;
  name: string;
  subtitle: string;
  target_date: string; // YYYY-MM-DD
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
  updated_at: string;
};

export type ImpulseCategory =
  | "Déménagement"
  | "Changement de cap"
  | "Achat important"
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

export type CockpitTab = "today" | "goals" | "finances" | "progress";
