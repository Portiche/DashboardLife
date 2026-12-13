"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useCockpit } from "@/context/CockpitContext";
import { addDays, parseDateKey } from "@/lib/date";
import { ensureFreshToken, fetchStravaActivities, mergeActivities } from "@/lib/strava";
import type { StravaConnection } from "@/types/cockpit";

/** Synchronise Strava : récupère les nouvelles activités et coche l'habitude liée. */
export function useStravaSync() {
  const { data, todayKey, updateSettings, updateDailyLog } = useCockpit();
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const sync = useCallback(
    async (connArg?: StravaConnection): Promise<number | null> => {
      const d = dataRef.current;
      const base = connArg ?? d.settings.integrations.strava;
      if (!base) return null;
      setSyncing(true);
      setError(null);
      try {
        const conn = await ensureFreshToken(base);
        const latest = conn.activities[0]?.date;
        const fromKey = latest ? addDays(latest, -3) : d.settings.compass.start_date || addDays(todayKey, -90);
        const after = Math.floor(parseDateKey(fromKey).getTime() / 1000);
        const fresh = await fetchStravaActivities(conn, after);
        const known = new Set(conn.activities.map((a) => a.id));
        const added = fresh.filter((a) => !known.has(a.id));

        const next: StravaConnection = {
          ...conn,
          activities: mergeActivities(conn.activities, fresh),
          last_sync: new Date().toISOString(),
        };
        updateSettings((p) => ({
          ...p,
          integrations: {
            ...p.integrations,
            strava: { ...next, habit_id: p.integrations.strava?.habit_id ?? next.habit_id },
          },
        }));

        const habitId = d.settings.integrations.strava?.habit_id ?? next.habit_id;
        if (habitId) {
          const dates = new Set(fresh.map((a) => a.date).filter((x) => x <= todayKey));
          for (const date of dates) {
            if (d.daily_logs[date]?.habits_completed?.[habitId]) continue;
            updateDailyLog(date, (prev) => ({
              ...prev,
              habits_completed: { ...prev.habits_completed, [habitId]: true },
            }));
          }
        }
        return added.length;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur Strava");
        return null;
      } finally {
        setSyncing(false);
      }
    },
    [todayKey, updateSettings, updateDailyLog]
  );

  return { sync, syncing, error };
}
