import type { FinanceTransaction, TransactionType } from "@/types/cockpit";

export type ParsedTx = {
  key: string;
  date: string; // YYYY-MM-DD
  type: TransactionType;
  amount: number; // positif
  label: string;
  category: string;
  duplicate: boolean;
};

/* --------------------------------------------------------- Catégories */

const RULES: Array<{ re: RegExp; cat: string; type?: TransactionType }> = [
  { re: /salaire|paie|payroll|remuneration|rémunération/i, cat: "Salaire", type: "income" },
  { re: /caf |pole emploi|pôle emploi|france travail|remboursement|rembt|cpam|ameli/i, cat: "Autre", type: "income" },
  { re: /loyer|foncia|nexity|agence immo|bailleur/i, cat: "Loyer" },
  {
    re: /carrefour|leclerc|auchan|lidl|intermarch|super u|hyper u|monoprix|franprix|casino|aldi|picard|biocoop|naturalia|grand frais|netto|cora|spar|g20|carrefour city/i,
    cat: "Courses",
  },
  {
    re: /sncf|ouigo|ratp|uber(?! *eats)|bolt|blablacar|total|esso|shell|bp |avia|station|essence|carburant|peage|péage|vinci autoroute|parking|tcl|tisseo|navigo|lime|transavia|easyjet|ryanair|air france/i,
    cat: "Transport",
  },
  {
    re: /netflix|spotify|deezer|disney|prime video|amazon prime|apple\.com|icloud|google|youtube|canal|free mobile|sfr|orange|bouygues|sosh|red by|basic.?fit|fitness park|keep cool|on air|salle de sport|chatgpt|openai|anthropic|claude/i,
    cat: "Abonnements",
  },
  { re: /edf|engie|total ?energ|veolia|eau de|suez|assurance|maif|macif|matmut|axa|allianz|groupama|mutuelle|impots|impôts|dgfip|amende/i, cat: "Factures" },
  { re: /pharmacie|medecin|médecin|docteur|dentiste|kine|kiné|ophtalmo|doctolib|hopital|hôpital|laboratoire|psy/i, cat: "Santé" },
  {
    re: /restaurant|resto|mcdo|mc donald|burger|kfc|quick|sushi|pizza|uber ?eats|deliveroo|just ?eat|bar |brasserie|cafe|café|starbucks|cinema|cinéma|ugc|pathe|pathé|fnac|decathlon|steam|playstation|xbox|bowling|concert|ticketmaster/i,
    cat: "Loisirs",
  },
];

export function guessCategory(label: string, type: TransactionType) {
  for (const r of RULES) {
    if (r.re.test(label) && (!r.type || r.type === type)) return r.cat;
  }
  return type === "income" ? "Autre" : "Autre";
}

/* -------------------------------------------------------------- Utils */

function parseAmount(raw: string): number | null {
  let s = raw.replace(/[€\s  ]/g, "").replace(/^\+/, "");
  if (!s) return null;
  // 1.234,56 → 1234.56 ; 1,234.56 → 1234.56 ; 12,5 → 12.5
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function parseDate(raw: string): string | null {
  const s = raw.trim().replace(/"/g, "");
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  m = s.match(/^(\d{4})(\d{2})(\d{2})/); // OFX 20261213
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}

function cleanLabel(s: string) {
  return s
    .replace(/\s+/g, " ")
    .replace(/^(CB|PRLV SEPA|PRLV|VIR SEPA|VIR INST|VIR|CARTE|PAIEMENT PAR CARTE|ACHAT CB)\s+/i, "")
    .replace(/\s+\d{2}\/\d{2}(\/\d{2,4})?$/, "")
    .trim()
    .slice(0, 80);
}

function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = !q;
    } else if (ch === sep && !q) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();

/* ---------------------------------------------------------------- CSV */

type RawRow = { date: string; amount: number; label: string };

function parseCsv(text: string): RawRow[] {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];

  // Ligne d'en-tête : la première qui contient « date »
  let headerIdx = lines.findIndex((l) => /date/i.test(l));
  if (headerIdx < 0) headerIdx = 0;
  const headerLine = lines[headerIdx];
  const sep = [";", ",", "\t"].sort((a, b) => headerLine.split(b).length - headerLine.split(a).length)[0];
  const header = splitCsvLine(headerLine, sep).map(norm);

  const find = (...keys: string[]) => header.findIndex((h) => keys.some((k) => h.includes(k)));
  const iDate = (() => {
    const op = header.findIndex((h) => h.includes("date") && (h.includes("op") || h.includes("comptab")));
    return op >= 0 ? op : find("date");
  })();
  const iLabel = (() => {
    for (const k of ["libelle", "label", "description", "intitule", "detail", "beneficiaire", "tiers", "nature", "operation"]) {
      const i = header.findIndex((h) => h.includes(k) && !h.includes("date"));
      if (i >= 0) return i;
    }
    return -1;
  })();
  const iAmount = header.findIndex((h) => /^montant|amount|^valeur$|montant \(eur/.test(h));
  const iDebit = find("debit");
  const iCredit = find("credit");

  if (iDate < 0 || (iAmount < 0 && iDebit < 0 && iCredit < 0)) return [];

  const rows: RawRow[] = [];
  for (const line of lines.slice(headerIdx + 1)) {
    const cells = splitCsvLine(line, sep);
    const date = parseDate(cells[iDate] ?? "");
    if (!date) continue;
    let amount: number | null = null;
    if (iAmount >= 0) amount = parseAmount(cells[iAmount] ?? "");
    else {
      const d = parseAmount(cells[iDebit] ?? "");
      const c = parseAmount(cells[iCredit] ?? "");
      if (c) amount = Math.abs(c);
      else if (d) amount = -Math.abs(d);
    }
    if (amount === null || amount === 0) continue;
    const label =
      iLabel >= 0
        ? cells[iLabel]
        : cells.filter((_, i) => i !== iDate && i !== iAmount && i !== iDebit && i !== iCredit).join(" ");
    rows.push({ date, amount, label: cleanLabel(label ?? "") });
  }
  return rows;
}

/* ---------------------------------------------------------------- OFX */

function parseOfx(text: string): RawRow[] {
  const rows: RawRow[] = [];
  const blocks = text.split(/<STMTTRN>/i).slice(1);
  const tag = (b: string, t: string) => b.match(new RegExp(`<${t}>([^<\\r\\n]*)`, "i"))?.[1]?.trim() ?? "";
  for (const b of blocks) {
    const date = parseDate(tag(b, "DTPOSTED"));
    const amount = parseAmount(tag(b, "TRNAMT"));
    if (!date || amount === null || amount === 0) continue;
    const label = [tag(b, "NAME"), tag(b, "MEMO")].filter(Boolean).join(" ");
    rows.push({ date, amount, label: cleanLabel(label) });
  }
  return rows;
}

/* ------------------------------------------------------------ Public */

export function txKey(date: string, amount: number, type: TransactionType) {
  return `${date}|${type}|${Math.round(amount * 100)}`;
}

export function parseBankStatement(text: string, existing: FinanceTransaction[]): ParsedTx[] {
  const raw = /<OFX>|<STMTTRN>/i.test(text) ? parseOfx(text) : parseCsv(text);

  // Doublons : même date, même sens, même montant qu'une opération déjà saisie
  const counts = new Map<string, number>();
  for (const t of existing) {
    const k = txKey(t.date, t.amount, t.type);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }

  return raw
    .map((r, i) => {
      const type: TransactionType = r.amount > 0 ? "income" : "expense";
      const amount = Math.abs(Math.round(r.amount * 100) / 100);
      const k = txKey(r.date, amount, type);
      const left = counts.get(k) ?? 0;
      if (left > 0) counts.set(k, left - 1);
      return {
        key: `${k}|${i}`,
        date: r.date,
        type,
        amount,
        label: r.label,
        category: guessCategory(r.label, type),
        duplicate: left > 0,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}
