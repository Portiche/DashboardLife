import type { StravaActivity, StravaConnection } from "@/types/cockpit";

export const STRAVA_CLIENT_ID = process.env.NEXT_PUBLIC_STRAVA_CLIENT_ID ?? "";
export const isStravaConfigured = Boolean(STRAVA_CLIENT_ID);

export function stravaRedirectUri() {
  return `${window.location.origin}/?strava=callback`;
}

export function stravaAuthorizeUrl() {
  const p = new URLSearchParams({
    client_id: STRAVA_CLIENT_ID,
    redirect_uri: stravaRedirectUri(),
    response_type: "code",
    approval_prompt: "auto",
    scope: "read,activity:read_all",
  });
  return `https://www.strava.com/oauth/authorize?${p.toString()}`;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error ?? `Erreur ${res.status}`);
  return json as T;
}

type TokenResponse = { access_token: string; refresh_token: string; expires_at: number; athlete?: string };

export async function exchangeStravaCode(code: string): Promise<StravaConnection> {
  const t = await post<TokenResponse>("/api/strava/token", { code });
  return {
    access_token: t.access_token,
    refresh_token: t.refresh_token,
    expires_at: t.expires_at,
    athlete: t.athlete ?? "",
    connected_at: new Date().toISOString(),
    last_sync: null,
    habit_id: "",
    activities: [],
  };
}

export async function ensureFreshToken(conn: StravaConnection): Promise<StravaConnection> {
  if (conn.expires_at * 1000 > Date.now() + 120_000) return conn;
  const t = await post<TokenResponse>("/api/strava/token", { refresh_token: conn.refresh_token });
  return { ...conn, access_token: t.access_token, refresh_token: t.refresh_token, expires_at: t.expires_at };
}

export async function fetchStravaActivities(conn: StravaConnection, afterEpoch: number) {
  const r = await post<{ activities: StravaActivity[] }>("/api/strava/activities", {
    access_token: conn.access_token,
    after: afterEpoch,
  });
  return r.activities;
}

/** Fusionne par identifiant, garde les 600 plus récentes. */
export function mergeActivities(prev: StravaActivity[], next: StravaActivity[]) {
  const map = new Map<number, StravaActivity>();
  for (const a of prev) map.set(a.id, a);
  for (const a of next) map.set(a.id, a);
  return [...map.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 600);
}

export const STRAVA_TYPE_FR: Record<string, string> = {
  Run: "Course",
  TrailRun: "Trail",
  VirtualRun: "Course (virtuelle)",
  Ride: "Vélo",
  VirtualRide: "Vélo (virtuel)",
  EBikeRide: "Vélo électrique",
  GravelRide: "Gravel",
  MountainBikeRide: "VTT",
  Walk: "Marche",
  Hike: "Randonnée",
  Swim: "Natation",
  WeightTraining: "Muscu",
  Workout: "Séance",
  Crossfit: "Crossfit",
  HighIntensityIntervalTraining: "HIIT",
  Yoga: "Yoga",
  Pilates: "Pilates",
};
