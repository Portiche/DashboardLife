import type {
  CockpitData,
  CockpitSettings,
  DailyLog,
  FinanceTransaction,
  ImpulseDecision,
  ProjectItem,
  WeeklyReview,
} from "@/types/cockpit";
import { createEmptyCockpitData } from "./defaults";
import { toLocalDateKey } from "./date";
import { getSupabaseClient } from "./supabase";

const LOCAL_STORAGE_KEY = "life_cockpit_data_v1";

export function loadLocalCockpitData(): CockpitData {
  if (typeof window === "undefined") return createEmptyCockpitData();
  const todayKey = toLocalDateKey();
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return createEmptyCockpitData(todayKey);
    const parsed = JSON.parse(raw) as Partial<CockpitData>;
    const base = createEmptyCockpitData(todayKey);
    return {
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
      impulse_decisions: Array.isArray(parsed.impulse_decisions)
        ? parsed.impulse_decisions
        : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      daily_logs:
        parsed.daily_logs && typeof parsed.daily_logs === "object"
          ? parsed.daily_logs
          : {},
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      weekly_reviews:
        parsed.weekly_reviews && typeof parsed.weekly_reviews === "object"
          ? parsed.weekly_reviews
          : {},
    };
  } catch {
    return createEmptyCockpitData();
  }
}

export function saveLocalCockpitData(data: CockpitData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export async function fetchAllFromSupabase(userId: string): Promise<CockpitData> {
  const client = getSupabaseClient();
  if (!client) throw new Error("Supabase non configuré");

  const [settingsRes, impulseRes, txRes, logsRes, projectsRes, weeklyRes] =
    await Promise.all([
      client.from("cockpit_settings").select("*").eq("user_id", userId).maybeSingle(),
      client
        .from("impulse_decisions")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      client
        .from("finance_transactions")
        .select("*")
        .eq("user_id", userId)
        .order("date", { ascending: false }),
      client
        .from("daily_logs")
        .select("*")
        .eq("user_id", userId)
        .order("date", { ascending: false }),
      client
        .from("projects")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: true }),
      client.from("weekly_reviews").select("*").eq("user_id", userId),
    ]);

  const firstError =
    settingsRes.error ||
    impulseRes.error ||
    txRes.error ||
    logsRes.error ||
    projectsRes.error ||
    weeklyRes.error;
  if (firstError) throw firstError;

  const base = createEmptyCockpitData(toLocalDateKey());
  const s = settingsRes.data;
  const settings: CockpitSettings = s
    ? {
        active_phase_id: s.active_phase_id ?? base.settings.active_phase_id,
        phases: Array.isArray(s.phases) && s.phases.length > 0 ? s.phases : base.settings.phases,
        finance_initial_balance: Number(s.finance_initial_balance ?? 0),
        finance_milestones:
          Array.isArray(s.finance_milestones) && s.finance_milestones.length > 0
            ? s.finance_milestones
            : base.settings.finance_milestones,
        habits: Array.isArray(s.habits) && s.habits.length > 0 ? s.habits : base.settings.habits,
        timer_default_minutes: Number(s.timer_default_minutes ?? 45),
        updated_at: s.updated_at ?? new Date().toISOString(),
      }
    : base.settings;

  const impulse_decisions: ImpulseDecision[] = (impulseRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    category: r.category,
    amount: r.amount !== null ? Number(r.amount) : null,
    created_at: r.created_at,
    unlock_at: r.unlock_at,
    status: r.status,
    resolved_at: r.resolved_at,
    note: r.note ?? "",
  }));

  const transactions: FinanceTransaction[] = (txRes.data ?? []).map((r) => ({
    id: r.id,
    date: r.date,
    type: r.type,
    amount: Number(r.amount),
    category: r.category,
    note: r.note ?? "",
    created_at: r.created_at,
  }));

  const daily_logs: Record<string, DailyLog> = {};
  for (const r of logsRes.data ?? []) {
    daily_logs[r.date] = {
      date: r.date,
      bedtime: r.bedtime ?? "",
      sleep_hours: r.sleep_hours !== null ? Number(r.sleep_hours) : null,
      energy: r.energy !== null ? Number(r.energy) : null,
      habits_completed: r.habits_completed ?? {},
      action_cash: r.action_cash ?? "",
      action_cash_done: Boolean(r.action_cash_done),
      project_block: r.project_block ?? "",
      project_block_done: Boolean(r.project_block_done),
      project_block_minutes: Number(r.project_block_minutes ?? 0),
      deliverable: r.deliverable ?? "",
      deliverable_done: Boolean(r.deliverable_done),
      mood: r.mood !== null ? Number(r.mood) : null,
      clarity: r.clarity !== null ? Number(r.clarity) : null,
      stress: r.stress !== null ? Number(r.stress) : null,
      q_acted_for_self: r.q_acted_for_self,
      q_contacted_loved_one: r.q_contacted_loved_one,
      q_aligned_with_plan: r.q_aligned_with_plan,
      evening_note: r.evening_note ?? "",
      updated_at: r.updated_at ?? new Date().toISOString(),
    };
  }

  const projects: ProjectItem[] = (projectsRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description ?? "",
    status: r.status,
    progress: Number(r.progress ?? 0),
    next_step: r.next_step ?? "",
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));

  const weekly_reviews: Record<string, WeeklyReview> = {};
  for (const r of weeklyRes.data ?? []) {
    weekly_reviews[r.week_key] = {
      week_key: r.week_key,
      adjustment: r.adjustment ?? "",
      updated_at: r.updated_at ?? new Date().toISOString(),
    };
  }

  return {
    settings,
    impulse_decisions,
    transactions,
    daily_logs,
    projects,
    weekly_reviews,
  };
}

export async function pushAllToSupabase(userId: string, data: CockpitData): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  // Clear and replace user's dataset cleanly for demo load / JSON import / reset
  await Promise.all([
    client.from("impulse_decisions").delete().eq("user_id", userId),
    client.from("finance_transactions").delete().eq("user_id", userId),
    client.from("daily_logs").delete().eq("user_id", userId),
    client.from("projects").delete().eq("user_id", userId),
    client.from("weekly_reviews").delete().eq("user_id", userId),
  ]);

  const { error: settingsErr } = await client.from("cockpit_settings").upsert({
    user_id: userId,
    active_phase_id: data.settings.active_phase_id,
    phases: data.settings.phases,
    finance_initial_balance: data.settings.finance_initial_balance,
    finance_milestones: data.settings.finance_milestones,
    habits: data.settings.habits,
    timer_default_minutes: data.settings.timer_default_minutes,
    updated_at: new Date().toISOString(),
  });
  if (settingsErr) throw settingsErr;

  if (data.impulse_decisions.length > 0) {
    const { error } = await client.from("impulse_decisions").insert(
      data.impulse_decisions.map((d) => ({ ...d, user_id: userId }))
    );
    if (error) throw error;
  }

  if (data.transactions.length > 0) {
    const { error } = await client.from("finance_transactions").insert(
      data.transactions.map((t) => ({ ...t, user_id: userId }))
    );
    if (error) throw error;
  }

  const logRows = Object.values(data.daily_logs).map((l) => ({
    id: `${userId}_${l.date}`,
    user_id: userId,
    ...l,
  }));
  if (logRows.length > 0) {
    const { error } = await client.from("daily_logs").insert(logRows);
    if (error) throw error;
  }

  if (data.projects.length > 0) {
    const { error } = await client.from("projects").insert(
      data.projects.map((p) => ({ ...p, user_id: userId }))
    );
    if (error) throw error;
  }

  const weeklyRows = Object.values(data.weekly_reviews).map((w) => ({
    id: `${userId}_${w.week_key}`,
    user_id: userId,
    ...w,
  }));
  if (weeklyRows.length > 0) {
    const { error } = await client.from("weekly_reviews").insert(weeklyRows);
    if (error) throw error;
  }
}

export async function upsertSettingsRemote(userId: string, settings: CockpitSettings) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from("cockpit_settings").upsert({
    user_id: userId,
    active_phase_id: settings.active_phase_id,
    phases: settings.phases,
    finance_initial_balance: settings.finance_initial_balance,
    finance_milestones: settings.finance_milestones,
    habits: settings.habits,
    timer_default_minutes: settings.timer_default_minutes,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

export async function upsertDailyLogRemote(userId: string, log: DailyLog) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from("daily_logs").upsert({
    id: `${userId}_${log.date}`,
    user_id: userId,
    ...log,
  });
  if (error) throw error;
}

export async function upsertImpulseRemote(userId: string, item: ImpulseDecision) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from("impulse_decisions").upsert({
    ...item,
    user_id: userId,
  });
  if (error) throw error;
}

export async function deleteImpulseRemote(userId: string, id: string) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client
    .from("impulse_decisions")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function upsertTransactionRemote(userId: string, tx: FinanceTransaction) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from("finance_transactions").upsert({
    ...tx,
    user_id: userId,
  });
  if (error) throw error;
}

export async function deleteTransactionRemote(userId: string, id: string) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client
    .from("finance_transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function upsertProjectRemote(userId: string, project: ProjectItem) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from("projects").upsert({
    ...project,
    user_id: userId,
  });
  if (error) throw error;
}

export async function deleteProjectRemote(userId: string, id: string) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client
    .from("projects")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function upsertWeeklyReviewRemote(userId: string, review: WeeklyReview) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from("weekly_reviews").upsert({
    id: `${userId}_${review.week_key}`,
    user_id: userId,
    ...review,
  });
  if (error) throw error;
}
