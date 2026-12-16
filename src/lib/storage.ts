import type {
  CockpitData,
  CockpitSettings,
  DailyLog,
  FinanceTransaction,
  ImpulseDecision,
  ProjectItem,
  Prospect,
  WeeklyReview,
} from "@/types/cockpit";
import {
  createEmptyCockpitData,
  normalizeAnchors,
  normalizeCompass,
  normalizeIntegrations,
  normalizeCockpitData,
  normalizeDailyLog,
  normalizeProject,
  normalizeWeeklyReview,
} from "./defaults";
import { toLocalDateKey } from "./date";
import { normalizeProspects } from "./prospects";
import { getSupabaseClient } from "./supabase";

const LOCAL_STORAGE_KEY = "life_cockpit_data_v1";

export function loadLocalCockpitData(): CockpitData {
  const todayKey = toLocalDateKey();
  if (typeof window === "undefined") return createEmptyCockpitData(todayKey);
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return createEmptyCockpitData(todayKey);
    return normalizeCockpitData(JSON.parse(raw) as Partial<CockpitData>, todayKey);
  } catch {
    return createEmptyCockpitData(todayKey);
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

/* ---------------------------------------------------------------------------
 * Compatibilité schéma : les colonnes ajoutées en v2 (supabase/migrations/002)
 * peuvent ne pas exister encore côté Supabase. Si l'écriture échoue pour une
 * colonne inconnue, on retente sans les champs v2 : rien n'est perdu
 * localement, et la synchro reprend complètement dès que la migration est
 * appliquée.
 * ------------------------------------------------------------------------- */

/** Colonnes absentes détectées côté Supabase, par table. */
const missingColumns: Record<string, Set<string>> = {};

function parseMissingColumn(err: { code?: string; message?: string } | null): string | null {
  if (!err) return null;
  const msg = err.message ?? "";
  const m =
    msg.match(/Could not find the '([^']+)' column/i) ?? msg.match(/column "?([a-z_]+)"? .*does not exist/i);
  if (m) return m[1];
  return null;
}

function strip<T extends Record<string, unknown>>(table: string, row: T): T {
  const missing = missingColumns[table];
  if (!missing || missing.size === 0) return row;
  const copy = { ...row };
  for (const col of missing) delete copy[col];
  return copy;
}

/** Table absente (migration pas encore appliquée) : PostgREST PGRST205 ou Postgres 42P01. */
function isMissingTable(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return err.code === "PGRST205" || err.code === "42P01" || /could not find the table|relation .* does not exist/i.test(err.message ?? "");
}

const PROSPECTS_MIGRATION_HINT =
  "Table « prospects » absente côté Supabase : applique supabase/migrations/006_prospects.sql. Tes prospects restent enregistrés sur cet appareil.";

async function writeProspects(rows: Record<string, unknown>[], mode: "upsert" | "insert") {
  try {
    await writeRows("prospects", rows, mode);
  } catch (err) {
    if (isMissingTable(err as { code?: string; message?: string })) throw new Error(PROSPECTS_MIGRATION_HINT);
    throw err;
  }
}

export function isLegacySchemaDetected(): boolean {
  return Object.values(missingColumns).some((s) => s.size > 0);
}

async function writeRows(
  table: string,
  rows: Record<string, unknown>[],
  mode: "upsert" | "insert"
) {
  const client = getSupabaseClient();
  if (!client || rows.length === 0) return;

  const run = (payload: Record<string, unknown>[]) =>
    mode === "upsert" ? client.from(table).upsert(payload) : client.from(table).insert(payload);

  // Retente en retirant une à une les colonnes inconnues (migration pas encore appliquée).
  for (let attempt = 0; attempt < 8; attempt++) {
    const { error } = await run(rows.map((r) => strip(table, r)));
    if (!error) return;
    const col = parseMissingColumn(error);
    if (!col || !(col in rows[0]) || missingColumns[table]?.has(col)) throw error;
    (missingColumns[table] ??= new Set()).add(col);
  }
}

function settingsRow(userId: string, settings: CockpitSettings) {
  return {
    user_id: userId,
    active_phase_id: settings.active_phase_id,
    phases: settings.phases,
    finance_initial_balance: settings.finance_initial_balance,
    finance_milestones: settings.finance_milestones,
    habits: settings.habits,
    timer_default_minutes: settings.timer_default_minutes,
    vision: settings.vision,
    anchors: settings.anchors,
    compass: settings.compass,
    integrations: settings.integrations,
    updated_at: new Date().toISOString(),
  };
}

export async function fetchAllFromSupabase(userId: string): Promise<CockpitData> {
  const client = getSupabaseClient();
  if (!client) throw new Error("Supabase non configuré");

  const [settingsRes, impulseRes, txRes, logsRes, projectsRes, weeklyRes, prospectsRes] =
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
      client
        .from("prospects")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
    ]);

  const firstError =
    settingsRes.error ||
    impulseRes.error ||
    txRes.error ||
    logsRes.error ||
    projectsRes.error ||
    weeklyRes.error ||
    // Sans la migration 006, on garde le reste de la synchro.
    (isMissingTable(prospectsRes.error) ? null : prospectsRes.error);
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
        vision: s.vision ?? "",
        anchors: normalizeAnchors(s.anchors),
        compass: normalizeCompass(s.compass),
        integrations: normalizeIntegrations(s.integrations),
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
    daily_logs[r.date] = normalizeDailyLog({
      ...r,
      sleep_hours: r.sleep_hours !== null ? Number(r.sleep_hours) : null,
      energy: r.energy !== null ? Number(r.energy) : null,
      mood: r.mood !== null ? Number(r.mood) : null,
      clarity: r.clarity !== null ? Number(r.clarity) : null,
      stress: r.stress !== null ? Number(r.stress) : null,
      project_block_minutes: Number(r.project_block_minutes ?? 0),
    });
  }

  const projects: ProjectItem[] = (projectsRes.data ?? []).map((r) => normalizeProject(r));

  const weekly_reviews: Record<string, WeeklyReview> = {};
  for (const r of weeklyRes.data ?? []) {
    weekly_reviews[r.week_key] = normalizeWeeklyReview(r);
  }

  const prospects: Prospect[] = normalizeProspects(prospectsRes.error ? [] : prospectsRes.data ?? []);

  return { settings, impulse_decisions, transactions, daily_logs, projects, weekly_reviews, prospects };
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
    client.from("prospects").delete().eq("user_id", userId),
  ]);

  await writeRows("cockpit_settings", [settingsRow(userId, data.settings)], "upsert");
  await writeRows(
    "impulse_decisions",
    data.impulse_decisions.map((d) => ({ ...d, user_id: userId })),
    "insert"
  );
  await writeRows(
    "finance_transactions",
    data.transactions.map((t) => ({ ...t, user_id: userId })),
    "insert"
  );
  await writeRows(
    "daily_logs",
    Object.values(data.daily_logs).map((l) => ({ id: `${userId}_${l.date}`, user_id: userId, ...l })),
    "insert"
  );
  await writeRows(
    "projects",
    data.projects.map((p) => ({ ...p, user_id: userId })),
    "insert"
  );
  await writeRows(
    "weekly_reviews",
    Object.values(data.weekly_reviews).map((w) => ({
      id: `${userId}_${w.week_key}`,
      user_id: userId,
      ...w,
    })),
    "insert"
  );
  try {
    await writeProspects(
      data.prospects.map((p) => ({ ...p, user_id: userId })),
      "insert"
    );
  } catch (err) {
    // Migration 006 pas encore appliquée : le reste du jeu de données est bien envoyé.
    if (!(err instanceof Error && err.message === PROSPECTS_MIGRATION_HINT)) throw err;
  }
}

export async function upsertSettingsRemote(userId: string, settings: CockpitSettings) {
  await writeRows("cockpit_settings", [settingsRow(userId, settings)], "upsert");
}

export async function upsertDailyLogRemote(userId: string, log: DailyLog) {
  await writeRows("daily_logs", [{ id: `${userId}_${log.date}`, user_id: userId, ...log }], "upsert");
}

export async function upsertImpulseRemote(userId: string, item: ImpulseDecision) {
  await writeRows("impulse_decisions", [{ ...item, user_id: userId }], "upsert");
}

export async function upsertTransactionRemote(userId: string, tx: FinanceTransaction) {
  await writeRows("finance_transactions", [{ ...tx, user_id: userId }], "upsert");
}

export async function upsertProjectRemote(userId: string, project: ProjectItem) {
  await writeRows("projects", [{ ...project, user_id: userId }], "upsert");
}

export async function upsertWeeklyReviewRemote(userId: string, review: WeeklyReview) {
  await writeRows(
    "weekly_reviews",
    [{ id: `${userId}_${review.week_key}`, user_id: userId, ...review }],
    "upsert"
  );
}

export async function upsertProspectRemote(userId: string, prospect: Prospect) {
  await writeProspects([{ ...prospect, user_id: userId }], "upsert");
}

async function deleteRow(table: string, userId: string, id: string) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from(table).delete().eq("id", id).eq("user_id", userId);
  if (error) throw error;
}

export const deleteImpulseRemote = (userId: string, id: string) =>
  deleteRow("impulse_decisions", userId, id);
export const deleteTransactionRemote = (userId: string, id: string) =>
  deleteRow("finance_transactions", userId, id);
export const deleteProjectRemote = (userId: string, id: string) =>
  deleteRow("projects", userId, id);
export const deleteProspectRemote = (userId: string, id: string) =>
  deleteRow("prospects", userId, id);
