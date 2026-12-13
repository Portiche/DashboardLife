/**
 * Échange un code OAuth Strava (ou un refresh token) contre des jetons.
 * Le secret client reste côté serveur (variable d'environnement STRAVA_CLIENT_SECRET).
 */
export async function POST(request: Request) {
  const clientId = process.env.STRAVA_CLIENT_ID ?? process.env.NEXT_PUBLIC_STRAVA_CLIENT_ID;
  const clientSecret = process.env.STRAVA_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return Response.json({ error: "Strava n'est pas configuré sur le serveur." }, { status: 501 });
  }

  let body: { code?: string; refresh_token?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Requête invalide." }, { status: 400 });
  }

  const params = new URLSearchParams({ client_id: clientId, client_secret: clientSecret });
  if (typeof body.code === "string" && body.code) {
    params.set("code", body.code);
    params.set("grant_type", "authorization_code");
  } else if (typeof body.refresh_token === "string" && body.refresh_token) {
    params.set("refresh_token", body.refresh_token);
    params.set("grant_type", "refresh_token");
  } else {
    return Response.json({ error: "code ou refresh_token requis." }, { status: 400 });
  }

  const res = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params,
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    return Response.json({ error: json?.message ?? "Refus de Strava." }, { status: res.status });
  }

  const athlete = json.athlete ? `${json.athlete.firstname ?? ""} ${json.athlete.lastname ?? ""}`.trim() : undefined;
  return Response.json({
    access_token: json.access_token,
    refresh_token: json.refresh_token,
    expires_at: json.expires_at,
    athlete,
  });
}
