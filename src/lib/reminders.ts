/**
 * Rappels du matin et du soir via le calendrier du téléphone (.ics).
 * Heures « flottantes » (sans fuseau) : le rappel sonne à 7h30 là où tu es,
 * en France comme en Australie. Fonctionne app fermée, sans serveur.
 */

export const DEFAULT_REMINDERS = { morning: "07:30", evening: "21:30" };

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isTime = (v: unknown): v is string => typeof v === "string" && TIME_RE.test(v);

function esc(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

function stamp(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function localDate(d: Date) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
}

function event(opts: { uid: string; day: string; time: string; title: string; body: string; url: string; now: Date }) {
  const start = opts.time.replace(":", "");
  return [
    "BEGIN:VEVENT",
    `UID:${opts.uid}`,
    `DTSTAMP:${stamp(opts.now)}`,
    `DTSTART:${opts.day}T${start}00`,
    "DURATION:PT5M",
    "RRULE:FREQ=DAILY",
    `SUMMARY:${esc(opts.title)}`,
    `DESCRIPTION:${esc(`${opts.body}\n\n${opts.url}`)}`,
    `URL:${opts.url}`,
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(opts.title)}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
  ].join("\r\n");
}

export function buildRemindersIcs(origin: string, r: { morning: string | null; evening: string | null }) {
  const now = new Date();
  const day = localDate(now);
  const events: string[] = [];
  if (r.morning) {
    events.push(
      event({
        uid: "cockpit-rappel-matin@cockpit",
        day,
        time: r.morning,
        title: "☀️ Démarrer ma journée",
        body: "2 minutes : tes 3 non négociables, relire ton pourquoi.",
        url: `${origin}/?do=start`,
        now,
      })
    );
  }
  if (r.evening) {
    events.push(
      event({
        uid: "cockpit-rappel-soir@cockpit",
        day,
        time: r.evening,
        title: "🌙 Finir ma journée",
        body: "2 minutes : coche ce que tu as tenu, note ta fierté du jour.",
        url: `${origin}/?do=end`,
        now,
      })
    );
  }
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cockpit//Rappels//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Cockpit",
    ...events,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function downloadIcs(content: string, filename = "cockpit-rappels.ics") {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* ------------------------------------------- ouvrir un questionnaire */

export type FlowKind = "start" | "end";
const PENDING_KEY = "cockpit_pending_flow";
export const FLOW_EVENT = "cockpit:flow";

export function requestFlow(kind: FlowKind) {
  try {
    sessionStorage.setItem(PENDING_KEY, kind);
  } catch {
    /* indisponible */
  }
  window.dispatchEvent(new CustomEvent(FLOW_EVENT, { detail: kind }));
}

export function consumePendingFlow(): FlowKind | null {
  try {
    const v = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    return v === "start" || v === "end" ? v : null;
  } catch {
    return null;
  }
}
