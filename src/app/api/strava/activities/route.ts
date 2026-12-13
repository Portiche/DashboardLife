/**
 * Récupère les activités Strava depuis une date (proxy minimal : renvoie
 * seulement date, type, distance et durée).
 */
export async function POST(request: Request) {
  let body: { access_token?: string; after?: number };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Requête invalide." }, { status: 400 });
  }
  if (typeof body.access_token !== "string" || !body.access_token) {
    return Response.json({ error: "access_token requis." }, { status: 400 });
  }
  const after = Number.isFinite(body.after) ? Math.max(0, Math.floor(Number(body.after))) : 0;

  const out: Array<{ id: number; date: string; type: string; name: string; km: number; minutes: number }> = [];
  for (let page = 1; page <= 10; page++) {
    const url = `https://www.strava.com/api/v3/athlete/activities?after=${after}&per_page=200&page=${page}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${body.access_token}` },
      cache: "no-store",
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      return Response.json({ error: json?.message ?? "Erreur Strava." }, { status: res.status });
    }
    const list = (await res.json()) as Array<Record<string, unknown>>;
    for (const a of list) {
      out.push({
        id: Number(a.id),
        date: String(a.start_date_local ?? a.start_date ?? "").slice(0, 10),
        type: String(a.sport_type ?? a.type ?? ""),
        name: String(a.name ?? ""),
        km: Math.round((Number(a.distance ?? 0) / 1000) * 100) / 100,
        minutes: Math.round(Number(a.moving_time ?? 0) / 60),
      });
    }
    if (list.length < 200) break;
  }

  return Response.json({ activities: out });
}
