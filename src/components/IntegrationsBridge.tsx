"use client";

import { useEffect, useRef } from "react";
import { useCockpit } from "@/context/CockpitContext";
import { useStravaSync } from "@/hooks/useStrava";
import { requestFlow } from "@/lib/reminders";
import { exchangeStravaCode } from "@/lib/strava";
import { useQuickActions } from "./QuickActions";
import { toast } from "./Toaster";

/**
 * Logique invisible :
 * - retour OAuth Strava (?strava=callback&code=…)
 * - liens d'action rapide (?do=start | end | seance | depense | sos | strava | c:<id> | h:<id>)
 * - synchro Strava automatique (au plus toutes les 30 min)
 */
export function IntegrationsBridge({ onExpense, onSos }: { onExpense: () => void; onSos: () => void }) {
  const { hydrated, syncStatus, user, data, updateSettings } = useCockpit();
  const { sync } = useStravaSync();
  const { sessionDone, bumpCommitment, toggleHabit } = useQuickActions();
  const handledUrl = useRef(false);
  const autoSynced = useRef(false);

  // Données prêtes : local hydraté, et cloud chargé si connecté
  const ready = hydrated && (!user || syncStatus === "synced" || syncStatus === "error");

  // 1. Paramètres d'URL (une seule fois)
  useEffect(() => {
    if (!ready || handledUrl.current) return;
    handledUrl.current = true;
    const url = new URL(window.location.href);
    const strava = url.searchParams.get("strava");
    const code = url.searchParams.get("code");
    const action = url.searchParams.get("do");
    if (!strava && !action) return;

    // Nettoie l'URL tout de suite (on garde l'onglet)
    const hash = action === "start" || action === "end" ? "#today" : url.hash;
    window.history.replaceState(null, "", `${url.pathname}${hash}`);

    if (strava === "callback") {
      if (!code) {
        toast("Connexion Strava annulée", { tone: "bad" });
        return;
      }
      void (async () => {
        try {
          const conn = await exchangeStravaCode(code);
          const sportHabit = data.settings.habits.find((h) => h.id === "sport" && !h.archived);
          const withHabit = { ...conn, habit_id: sportHabit?.id ?? "" };
          updateSettings((p) => ({ ...p, integrations: { ...p.integrations, strava: withHabit } }));
          toast(`Strava connecté${conn.athlete ? ` (${conn.athlete})` : ""}. Import de tes activités…`);
          const n = await sync(withHabit);
          if (n !== null) toast(`${n} activité(s) importée(s) depuis Strava`);
        } catch (e) {
          toast(e instanceof Error ? e.message : "Connexion Strava impossible", { tone: "bad" });
        }
      })();
      return;
    }

    queueMicrotask(() => {
      if (action === "start" || action === "end") {
        window.dispatchEvent(new HashChangeEvent("hashchange"));
        requestFlow(action);
      } else if (action === "seance" || action === "sport") {
        if (!sessionDone()) toast("Aucune habitude sport trouvée", { tone: "bad" });
      } else if (action === "depense") onExpense();
      else if (action === "sos") onSos();
      else if (action === "strava") void sync().then((n) => n !== null && toast(n > 0 ? `${n} nouvelle(s) activité(s)` : "Strava est à jour"));
      else if (action?.startsWith("c:")) bumpCommitment(action.slice(2));
      else if (action?.startsWith("h:")) toggleHabit(action.slice(2), true);
    });
  }, [ready, data.settings.habits, updateSettings, sync, sessionDone, bumpCommitment, toggleHabit, onExpense, onSos]);

  // 2. Synchro Strava automatique
  const strava = data.settings.integrations.strava;
  useEffect(() => {
    if (!ready || autoSynced.current || !strava) return;
    const last = strava.last_sync ? new Date(strava.last_sync).getTime() : 0;
    autoSynced.current = true;
    if (Date.now() - last < 30 * 60_000) return;
    void sync();
  }, [ready, strava, sync]);

  return null;
}
