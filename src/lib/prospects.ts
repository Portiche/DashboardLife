import type { CockpitSettings, Prospect, ProspectChannel, ProspectStatus } from "@/types/cockpit";
import { addDays } from "./date";

/** Mini-CRM « Prospects » : libellés, normalisation, compteurs et règles de statut. */

export const PROSPECT_STATUSES: Array<{ value: ProspectStatus; label: string }> = [
  { value: "a_contacter", label: "À contacter" },
  { value: "contacte", label: "Contacté" },
  { value: "relance", label: "Relancé" },
  { value: "rdv", label: "RDV" },
  { value: "signe", label: "Signé" },
  { value: "perdu", label: "Perdu" },
];

export const PROSPECT_CHANNELS: Array<{ value: ProspectChannel; label: string }> = [
  { value: "reseau", label: "Réseau" },
  { value: "terrain", label: "Terrain" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "email", label: "Email" },
];

export const STATUS_LABEL = Object.fromEntries(PROSPECT_STATUSES.map((s) => [s.value, s.label])) as Record<
  ProspectStatus,
  string
>;
export const CHANNEL_LABEL = Object.fromEntries(PROSPECT_CHANNELS.map((c) => [c.value, c.label])) as Record<
  ProspectChannel,
  string
>;

/** Délai par défaut avant la relance suivante, après un contact ou une relance. */
export const FOLLOWUP_DELAY_DAYS = 3;

/** Statuts qui attendent encore une relance. */
const WAITING: ProspectStatus[] = ["contacte", "relance"];
/** Statuts qui comptent comme un échange avec l'agence (date du dernier contact). */
const TOUCH: ProspectStatus[] = ["contacte", "relance", "rdv", "signe"];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isStatus = (v: unknown): v is ProspectStatus => PROSPECT_STATUSES.some((s) => s.value === v);
const isChannel = (v: unknown): v is ProspectChannel => PROSPECT_CHANNELS.some((c) => c.value === v);
const dateOrNull = (v: unknown) => (typeof v === "string" && DATE_RE.test(v.slice(0, 10)) ? v.slice(0, 10) : null);
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function normalizeProspect(raw: Partial<Prospect> & { id?: unknown }): Prospect | null {
  if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !raw.id) return null;
  const nowIso = new Date().toISOString();
  return {
    id: raw.id,
    agency: str(raw.agency) || "Agence",
    contact: str(raw.contact),
    city: str(raw.city),
    channel: isChannel(raw.channel) ? raw.channel : "reseau",
    status: isStatus(raw.status) ? raw.status : "a_contacter",
    last_contact_date: dateOrNull(raw.last_contact_date),
    next_followup: dateOrNull(raw.next_followup),
    note: str(raw.note),
    history: Array.isArray(raw.history)
      ? raw.history
          .filter((h) => h && DATE_RE.test(String(h.date)) && isStatus(h.status))
          .map((h) => ({ date: h.date, status: h.status }))
      : [],
    created_at: str(raw.created_at) || nowIso,
    updated_at: str(raw.updated_at) || nowIso,
  };
}

export function normalizeProspects(raw: unknown): Prospect[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((p) => normalizeProspect(p ?? {})).filter((p): p is Prospect => p !== null);
}

export function createProspect(
  input: { agency: string; contact?: string; city?: string; channel?: ProspectChannel },
  todayKey: string
): Prospect {
  const nowIso = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    agency: input.agency.trim(),
    contact: input.contact?.trim() ?? "",
    city: input.city?.trim() ?? "",
    channel: input.channel ?? "reseau",
    status: "a_contacter",
    last_contact_date: null,
    next_followup: null,
    note: "",
    history: [{ date: todayKey, status: "a_contacter" }],
    created_at: nowIso,
    updated_at: nowIso,
  };
}

/** A déjà eu ce statut (avant le changement en cours) ? */
const hadStatus = (p: Prospect, status: ProspectStatus) => p.status === status || p.history.some((h) => h.status === status);

/**
 * Applique un changement de statut et dit quels engagements incrémenter.
 * « Contacté » et « Signé » ne comptent qu'une fois par prospect : un aller-retour
 * de statut ne gonfle pas les compteurs.
 */
export function transitionProspect(
  p: Prospect,
  status: ProspectStatus,
  todayKey: string
): { next: Prospect; bumps: Array<{ commitmentId: string; delta: number }> } {
  if (p.status === status) return { next: p, bumps: [] };
  const bumps: Array<{ commitmentId: string; delta: number }> = [];
  if (status === "contacte" && !hadStatus(p, "contacte")) bumps.push({ commitmentId: "biz-contacts", delta: 1 });
  if (status === "signe" && !hadStatus(p, "signe")) bumps.push({ commitmentId: "biz-clients", delta: 1 });

  const touched = TOUCH.includes(status);
  let next_followup = p.next_followup;
  if (WAITING.includes(status)) next_followup = addDays(todayKey, FOLLOWUP_DELAY_DAYS);
  else if (status !== "a_contacter") next_followup = null;

  return {
    next: {
      ...p,
      status,
      last_contact_date: touched ? todayKey : p.last_contact_date,
      next_followup,
      history: [...p.history, { date: todayKey, status }],
    },
    bumps,
  };
}

/** Ajoute `delta` à un engagement (avec point d'historique du jour). Sans effet s'il n'existe pas. */
export function bumpCommitmentValue(
  settings: CockpitSettings,
  commitmentId: string,
  delta: number,
  todayKey: string
): CockpitSettings {
  if (!settings.compass.commitments.some((c) => c.id === commitmentId)) return settings;
  return {
    ...settings,
    compass: {
      ...settings.compass,
      commitments: settings.compass.commitments.map((c) => {
        if (c.id !== commitmentId) return c;
        const value = Math.max(0, Math.round((c.current_value + delta) * 100) / 100);
        return {
          ...c,
          current_value: value,
          history: [...c.history.filter((h) => h.date !== todayKey), { date: todayKey, value }],
        };
      }),
    },
  };
}

/** Prospects distincts passés au statut donné entre deux dates incluses. */
export function countReached(prospects: Prospect[], status: ProspectStatus, from: string, to: string): number {
  return prospects.filter((p) => p.history.some((h) => h.status === status && h.date >= from && h.date <= to)).length;
}

export function prospectCounters(prospects: Prospect[], todayKey: string) {
  return {
    contactsToday: countReached(prospects, "contacte", todayKey, todayKey),
    followupsDue: prospects.filter((p) => isFollowupDue(p, todayKey)).length,
  };
}

/** Relance due aujourd'hui ou en retard (prospect encore en attente de réponse). */
export function isFollowupDue(p: Prospect, todayKey: string): boolean {
  return WAITING.includes(p.status) && p.next_followup !== null && p.next_followup <= todayKey;
}
