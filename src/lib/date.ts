export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateKey(dt);
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatShortDateFr(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
}

export function formatFullDateFr(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function getDaysRemaining(targetDateKey: string, reference: Date | string = new Date()): number {
  const [ty, tm, td] = targetDateKey.split("-").map(Number);
  if (!ty || !tm || !td) return 0;

  let ry: number;
  let rm: number;
  let rd: number;

  if (typeof reference === "string") {
    [ry, rm, rd] = reference.split("-").map(Number);
  } else {
    ry = reference.getFullYear();
    rm = reference.getMonth() + 1;
    rd = reference.getDate();
  }

  const targetUtc = Date.UTC(ty, tm - 1, td);
  const refUtc = Date.UTC(ry, rm - 1, rd);
  return Math.round((targetUtc - refUtc) / 86400000);
}

export function formatCountdownLabel(daysRemaining: number): string {
  if (daysRemaining > 0) return `J-${daysRemaining}`;
  if (daysRemaining === 0) return "J-0";
  return `J+${Math.abs(daysRemaining)}`;
}

/** ISO week key YYYY-Www */
export function getIsoWeekKey(date: Date = new Date()): string {
  const dt = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function formatRemaining48h(unlockAtIso: string, nowMs: number): {
  unlocked: boolean;
  label: string;
  progressPct: number;
} {
  if (nowMs <= 0) {
    return { unlocked: false, label: "Verrouillé · 48h", progressPct: 0 };
  }
  const unlockMs = new Date(unlockAtIso).getTime();
  const totalMs = 48 * 60 * 60 * 1000;
  const remainingMs = unlockMs - nowMs;
  if (remainingMs <= 0) {
    return { unlocked: true, label: "48h écoulées — Décision déverrouillée", progressPct: 100 };
  }
  const elapsedPct = Math.min(100, Math.max(0, ((totalMs - remainingMs) / totalMs) * 100));
  const hours = Math.floor(remainingMs / (1000 * 60 * 60));
  const mins = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
  return {
    unlocked: false,
    label: `Verrouillé · ${hours}h ${String(mins).padStart(2, "0")}m`,
    progressPct: Math.round(elapsedPct),
  };
}

export function formatCurrencyEUR(value: number): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value);
}
