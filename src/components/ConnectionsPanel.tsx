"use client";

import React, { useState } from "react";
import { Check, Copy, FileUp, Landmark, RefreshCw, Smartphone, Unplug } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { useStravaSync } from "@/hooks/useStrava";
import { isStravaConfigured, STRAVA_TYPE_FR, stravaAuthorizeUrl } from "@/lib/strava";
import { formatShortDateFr } from "@/lib/date";
import { RemindersCard } from "./Reminders";
import { toast } from "./Toaster";
import { Badge, Button, cx } from "./ui";

function StravaLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169" />
    </svg>
  );
}

export function ConnectionsPanel({ onOpenBankImport }: { onOpenBankImport: () => void }) {
  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-line bg-canvas/40 p-4">
        <RemindersCard />
      </section>
      <StravaBlock />
      <BankBlock onOpenBankImport={onOpenBankImport} />
      <ShortcutsBlock />
    </div>
  );
}

/* ============================================================ Strava */

function StravaBlock() {
  const { data, updateSettings } = useCockpit();
  const { sync, syncing, error } = useStravaSync();
  const conn = data.settings.integrations.strava;
  const habits = data.settings.habits.filter((h) => !h.archived);
  const [confirmOff, setConfirmOff] = useState(false);

  const disconnect = () => {
    updateSettings((p) => ({ ...p, integrations: { ...p.integrations, strava: undefined } }));
    setConfirmOff(false);
    toast("Strava déconnecté");
  };

  return (
    <section className="rounded-xl border border-line bg-canvas/40 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#fc5200] text-white">
          <StravaLogo className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold">Strava</p>
            {conn ? <Badge tone="good">Connecté{conn.athlete ? ` · ${conn.athlete}` : ""}</Badge> : <Badge>Non connecté</Badge>}
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Tes activités cochent ton habitude sport toutes seules et alimentent tes engagements (nombre de séances, km, heures).
          </p>
        </div>
      </div>

      {conn ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>Une activité coche :</span>
            <select
              value={conn.habit_id}
              onChange={(e) =>
                updateSettings((p) => ({
                  ...p,
                  integrations: { ...p.integrations, strava: p.integrations.strava && { ...p.integrations.strava, habit_id: e.target.value } },
                }))
              }
              className="h-8 rounded-lg border border-line bg-canvas px-2 text-xs text-ink"
            >
              <option value="">— aucune habitude —</option>
              {habits.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label}
                </option>
              ))}
            </select>
          </div>

          {conn.activities.length > 0 && (
            <ul className="space-y-1">
              {conn.activities.slice(0, 4).map((a) => (
                <li key={a.id} className="flex items-center gap-3 text-xs">
                  <span className="w-12 shrink-0 tabular-nums text-faint">{formatShortDateFr(a.date)}</span>
                  <span className="min-w-0 flex-1 truncate text-ink">{a.name}</span>
                  <span className="shrink-0 text-muted">
                    {STRAVA_TYPE_FR[a.type] ?? a.type}
                    {a.km > 0 ? ` · ${a.km.toLocaleString("fr-FR")} km` : ""} · {a.minutes} min
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                const n = await sync();
                if (n !== null) toast(n > 0 ? `${n} nouvelle(s) activité(s)` : "Strava est à jour");
              }}
              disabled={syncing}
            >
              <RefreshCw className={cx("h-3.5 w-3.5", syncing && "animate-spin")} /> Synchroniser
            </Button>
            {confirmOff ? (
              <Button size="sm" variant="danger" onClick={disconnect}>
                Confirmer la déconnexion
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => setConfirmOff(true)}>
                <Unplug className="h-3.5 w-3.5" /> Déconnecter
              </Button>
            )}
            <span className="text-[11px] text-faint">
              {conn.last_sync ? `Dernière synchro : ${new Date(conn.last_sync).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}` : "Jamais synchronisé"}
              {` · ${conn.activities.length} activité(s)`}
            </span>
          </div>
          {error && <p className="text-xs text-bad">{error}</p>}
        </div>
      ) : isStravaConfigured ? (
        <div className="mt-4">
          <Button size="sm" className="bg-[#fc5200] text-white hover:bg-[#e34a00]" onClick={() => (window.location.href = stravaAuthorizeUrl())}>
            <StravaLogo className="h-3.5 w-3.5" /> Connecter Strava
          </Button>
        </div>
      ) : (
        <p className="mt-3 rounded-lg border border-dashed border-line px-3 py-2 text-[11px] leading-relaxed text-faint">
          Pas encore activé sur ce site : il faut créer une application Strava (gratuit) et ajouter ses clés dans Vercel. Les étapes
          sont dans le message de Claude.
        </p>
      )}
    </section>
  );
}

/* ============================================================== Banque */

function BankBlock({ onOpenBankImport }: { onOpenBankImport: () => void }) {
  return (
    <section className="rounded-xl border border-line bg-canvas/40 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-info/15 text-info">
          <Landmark className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Banque</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Importe le relevé exporté depuis ta banque (CSV ou OFX) : catégories devinées, doublons détectés. Ton épargne et ton
            engagement Australie se mettent à jour.
          </p>
        </div>
      </div>
      <div className="mt-4">
        <Button size="sm" variant="secondary" onClick={onOpenBankImport}>
          <FileUp className="h-3.5 w-3.5" /> Importer un relevé
        </Button>
      </div>
    </section>
  );
}

/* ========================================================== Raccourcis */

function ShortcutsBlock() {
  const [copied, setCopied] = useState<string | null>(null);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const links = [
    { key: "start", label: "Démarrer ma journée", path: "/?do=start" },
    { key: "end", label: "Finir ma journée", path: "/?do=end" },
    { key: "seance", label: "Séance faite", path: "/?do=seance" },
    { key: "depense", label: "Nouvelle dépense", path: "/?do=depense" },
    { key: "sos", label: "Coup de mou", path: "/?do=sos" },
    { key: "strava", label: "Synchro Strava", path: "/?do=strava" },
  ];

  const copy = async (k: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(k);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* indisponible */
    }
  };

  return (
    <section className="rounded-xl border border-line bg-canvas/40 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-focus/15 text-focus">
          <Smartphone className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Raccourcis téléphone</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Ajoute le site à ton écran d&apos;accueil (Partager → « Sur l&apos;écran d&apos;accueil »). Un appui long sur l&apos;icône
            propose « Séance faite » sur Android. Sur iPhone, crée un raccourci « Ouvrir l&apos;URL » avec un de ces liens.
          </p>
        </div>
      </div>
      <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {links.map((l) => (
          <button
            key={l.key}
            type="button"
            onClick={() => void copy(l.key, origin + l.path)}
            className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-left text-xs transition hover:border-line-strong"
          >
            <span>
              <span className="block font-medium text-ink">{l.label}</span>
              <span className="font-mono text-[10px] text-faint">{l.path}</span>
            </span>
            {copied === l.key ? <Check className="h-3.5 w-3.5 text-good" /> : <Copy className="h-3.5 w-3.5 text-faint" />}
          </button>
        ))}
      </div>
    </section>
  );
}
