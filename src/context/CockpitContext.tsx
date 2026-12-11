"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import type {
  CockpitData,
  CockpitSettings,
  DailyLog,
  FinanceTransaction,
  ImpulseCategory,
  ImpulseDecision,
  ImpulseStatus,
  ProjectItem,
  SyncStatus,
} from "@/types/cockpit";
import {
  createEmptyCockpitData,
  createEmptyDailyLog,
  generateDemoData,
} from "@/lib/defaults";
import { getIsoWeekKey, toLocalDateKey } from "@/lib/date";
import {
  deleteImpulseRemote,
  deleteProjectRemote,
  deleteTransactionRemote,
  fetchAllFromSupabase,
  loadLocalCockpitData,
  pushAllToSupabase,
  saveLocalCockpitData,
  upsertDailyLogRemote,
  upsertImpulseRemote,
  upsertProjectRemote,
  upsertSettingsRemote,
  upsertTransactionRemote,
  upsertWeeklyReviewRemote,
} from "@/lib/storage";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

type CockpitContextValue = {
  data: CockpitData;
  hydrated: boolean;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  todayKey: string;
  currentLog: DailyLog;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  user: User | null;
  supabaseEnabled: boolean;
  updateSettings: (updater: (prev: CockpitSettings) => CockpitSettings) => void;
  updateDailyLog: (dateKey: string, updater: (prev: DailyLog) => DailyLog) => void;
  addImpulseDecision: (input: {
    title: string;
    category: ImpulseCategory;
    amount: number | null;
    note?: string;
  }) => void;
  resolveImpulseDecision: (id: string, status: Exclude<ImpulseStatus, "pending">) => void;
  deleteImpulseDecision: (id: string) => void;
  addTransaction: (input: Omit<FinanceTransaction, "id" | "created_at">) => void;
  deleteTransaction: (id: string) => void;
  addProject: (input: {
    name: string;
    description: string;
    next_step: string;
    status?: ProjectItem["status"];
  }) => void;
  updateProject: (id: string, updater: (prev: ProjectItem) => ProjectItem) => void;
  deleteProject: (id: string) => void;
  updateWeeklyAdjustment: (weekKey: string, adjustment: string) => void;
  loadDemoData: () => Promise<void>;
  clearAllData: () => Promise<void>;
  exportJson: () => string;
  importJson: (raw: string) => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUpWithPassword: (email: string, password: string) => Promise<string>;
  signInWithMagicLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  forceRefreshRemote: () => Promise<void>;
};

const CockpitContext = createContext<CockpitContextValue | null>(null);

export function CockpitProvider({ children }: { children: React.ReactNode }) {
  const [todayKey, setTodayKey] = useState<string>("2026-01-01");
  const [selectedDate, setSelectedDate] = useState<string>("2026-01-01");
  const [data, setData] = useState<CockpitData>(() => createEmptyCockpitData("2026-01-01"));
  const [hydrated, setHydrated] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isSupabaseConfigured ? "auth_required" : "local"
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const userRef = useRef<User | null>(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Initial local hydration (runs after first paint to keep SSR & client markup identical)
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const clientToday = toLocalDateKey();
      setTodayKey(clientToday);
      setSelectedDate(clientToday);
      setData(loadLocalCockpitData());
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist locally whenever data changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveLocalCockpitData(data);
  }, [data, hydrated]);

  const syncFromRemote = useCallback(async (uid: string) => {
    setSyncStatus("syncing");
    setSyncError(null);
    try {
      const remote = await fetchAllFromSupabase(uid);
      const hasRemoteData =
        remote.transactions.length > 0 ||
        Object.keys(remote.daily_logs).length > 0 ||
        remote.projects.length > 0 ||
        remote.impulse_decisions.length > 0;

      if (!hasRemoteData) {
        const local = loadLocalCockpitData();
        const hasLocalData =
          local.transactions.length > 0 ||
          Object.keys(local.daily_logs).length > 0 ||
          local.projects.length > 0 ||
          local.impulse_decisions.length > 0;
        if (hasLocalData) {
          await pushAllToSupabase(uid, local);
          setData(local);
        } else {
          setData(remote);
        }
      } else {
        setData(remote);
      }

      setSyncStatus("synced");
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      setSyncStatus("error");
      setSyncError(err instanceof Error ? err.message : "Erreur de synchronisation");
    }
  }, []);

  // Supabase Auth + Realtime listener
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      return;
    }

    let channel: ReturnType<typeof client.channel> | null = null;
    let mounted = true;

    const init = async () => {
      const { data: sessionData } = await client.auth.getSession();
      if (!mounted) return;
      const currentUser = sessionData.session?.user ?? null;
      setUser(currentUser);

      if (currentUser) {
        await syncFromRemote(currentUser.id);
        channel = client
          .channel(`cockpit_rt_${currentUser.id}`)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", filter: `user_id=eq.${currentUser.id}` },
            () => {
              // Refresh remote quietly on cross-device edits
              fetchAllFromSupabase(currentUser.id)
                .then((fresh) => {
                  if (!mounted) return;
                  setData(fresh);
                  setSyncStatus("synced");
                  setLastSyncedAt(new Date().toISOString());
                })
                .catch(() => {});
            }
          )
          .subscribe();
      } else {
        setSyncStatus("auth_required");
      }
    };

    init();

    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        syncFromRemote(nextUser.id);
      } else {
        setSyncStatus("auth_required");
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
      if (channel) {
        client.removeChannel(channel);
      }
    };
  }, [syncFromRemote]);

  const runRemoteTask = useCallback(
    (key: string, fn: (uid: string) => Promise<void>, debounceMs = 0) => {
      const uid = userRef.current?.id;
      if (!uid) return;

      if (debounceTimers.current[key]) {
        clearTimeout(debounceTimers.current[key]);
      }

      const execute = async () => {
        setSyncStatus("syncing");
        setSyncError(null);
        try {
          await fn(uid);
          setSyncStatus("synced");
          setLastSyncedAt(new Date().toISOString());
        } catch (err) {
          setSyncStatus("error");
          setSyncError(err instanceof Error ? err.message : "Échec de sauvegarde");
        }
      };

      if (debounceMs > 0) {
        debounceTimers.current[key] = setTimeout(execute, debounceMs);
      } else {
        void execute();
      }
    },
    []
  );

  const updateSettings = useCallback(
    (updater: (prev: CockpitSettings) => CockpitSettings) => {
      setData((prev) => {
        const nextSettings = {
          ...updater(prev.settings),
          updated_at: new Date().toISOString(),
        };
        runRemoteTask("settings", (uid) => upsertSettingsRemote(uid, nextSettings), 350);
        return { ...prev, settings: nextSettings };
      });
    },
    [runRemoteTask]
  );

  const updateDailyLog = useCallback(
    (dateKey: string, updater: (prev: DailyLog) => DailyLog) => {
      setData((prev) => {
        const existing = prev.daily_logs[dateKey] ?? createEmptyDailyLog(dateKey);
        const nextLog: DailyLog = {
          ...updater(existing),
          date: dateKey,
          updated_at: new Date().toISOString(),
        };
        runRemoteTask(
          `log_${dateKey}`,
          (uid) => upsertDailyLogRemote(uid, nextLog),
          400
        );
        return {
          ...prev,
          daily_logs: {
            ...prev.daily_logs,
            [dateKey]: nextLog,
          },
        };
      });
    },
    [runRemoteTask]
  );

  const addImpulseDecision = useCallback(
    (input: {
      title: string;
      category: ImpulseCategory;
      amount: number | null;
      note?: string;
    }) => {
      const now = new Date();
      const item: ImpulseDecision = {
        id: crypto.randomUUID(),
        title: input.title.trim(),
        category: input.category,
        amount: input.amount,
        created_at: now.toISOString(),
        unlock_at: new Date(now.getTime() + 48 * 3600 * 1000).toISOString(),
        status: "pending",
        resolved_at: null,
        note: input.note?.trim() ?? "",
      };
      setData((prev) => ({
        ...prev,
        impulse_decisions: [item, ...prev.impulse_decisions],
      }));
      runRemoteTask(`impulse_${item.id}`, (uid) => upsertImpulseRemote(uid, item));
    },
    [runRemoteTask]
  );

  const resolveImpulseDecision = useCallback(
    (id: string, status: Exclude<ImpulseStatus, "pending">) => {
      setData((prev) => {
        const nextList = prev.impulse_decisions.map((item) => {
          if (item.id !== id) return item;
          if (Date.now() < new Date(item.unlock_at).getTime()) return item; // guard 48h lock
          const updated: ImpulseDecision = {
            ...item,
            status,
            resolved_at: new Date().toISOString(),
          };
          runRemoteTask(`impulse_${id}`, (uid) => upsertImpulseRemote(uid, updated));
          return updated;
        });
        return { ...prev, impulse_decisions: nextList };
      });
    },
    [runRemoteTask]
  );

  const deleteImpulseDecision = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        impulse_decisions: prev.impulse_decisions.filter((i) => i.id !== id),
      }));
      runRemoteTask(`impulse_del_${id}`, (uid) => deleteImpulseRemote(uid, id));
    },
    [runRemoteTask]
  );

  const addTransaction = useCallback(
    (input: Omit<FinanceTransaction, "id" | "created_at">) => {
      const tx: FinanceTransaction = {
        ...input,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        transactions: [tx, ...prev.transactions],
      }));
      runRemoteTask(`tx_${tx.id}`, (uid) => upsertTransactionRemote(uid, tx));
    },
    [runRemoteTask]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      runRemoteTask(`tx_del_${id}`, (uid) => deleteTransactionRemote(uid, id));
    },
    [runRemoteTask]
  );

  const addProject = useCallback(
    (input: {
      name: string;
      description: string;
      next_step: string;
      status?: ProjectItem["status"];
    }) => {
      const nowIso = new Date().toISOString();
      const project: ProjectItem = {
        id: crypto.randomUUID(),
        name: input.name.trim(),
        description: input.description.trim(),
        next_step: input.next_step.trim(),
        status: input.status ?? "active",
        progress: 0,
        created_at: nowIso,
        updated_at: nowIso,
      };
      setData((prev) => ({
        ...prev,
        projects: [...prev.projects, project],
      }));
      runRemoteTask(`proj_${project.id}`, (uid) => upsertProjectRemote(uid, project));
    },
    [runRemoteTask]
  );

  const updateProject = useCallback(
    (id: string, updater: (prev: ProjectItem) => ProjectItem) => {
      setData((prev) => {
        const projects = prev.projects.map((p) => {
          if (p.id !== id) return p;
          const updated: ProjectItem = {
            ...updater(p),
            updated_at: new Date().toISOString(),
          };
          runRemoteTask(
            `proj_${id}`,
            (uid) => upsertProjectRemote(uid, updated),
            350
          );
          return updated;
        });
        return { ...prev, projects };
      });
    },
    [runRemoteTask]
  );

  const deleteProject = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== id),
      }));
      runRemoteTask(`proj_del_${id}`, (uid) => deleteProjectRemote(uid, id));
    },
    [runRemoteTask]
  );

  const updateWeeklyAdjustment = useCallback(
    (weekKey: string, adjustment: string) => {
      const review = {
        week_key: weekKey || getIsoWeekKey(),
        adjustment,
        updated_at: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        weekly_reviews: {
          ...prev.weekly_reviews,
          [review.week_key]: review,
        },
      }));
      runRemoteTask(
        `week_${review.week_key}`,
        (uid) => upsertWeeklyReviewRemote(uid, review),
        450
      );
    },
    [runRemoteTask]
  );

  const loadDemoData = useCallback(async () => {
    const demo = generateDemoData();
    setData(demo);
    if (userRef.current) {
      setSyncStatus("syncing");
      try {
        await pushAllToSupabase(userRef.current.id, demo);
        setSyncStatus("synced");
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        setSyncStatus("error");
        setSyncError(err instanceof Error ? err.message : "Erreur sync démo");
      }
    }
  }, []);

  const clearAllData = useCallback(async () => {
    const empty = createEmptyCockpitData(toLocalDateKey());
    setData(empty);
    if (userRef.current) {
      setSyncStatus("syncing");
      try {
        await pushAllToSupabase(userRef.current.id, empty);
        setSyncStatus("synced");
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        setSyncStatus("error");
        setSyncError(err instanceof Error ? err.message : "Erreur reset");
      }
    }
  }, []);

  const exportJson = useCallback(() => {
    return JSON.stringify(data, null, 2);
  }, [data]);

  const importJson = useCallback(async (raw: string) => {
    const parsed = JSON.parse(raw) as CockpitData;
    if (!parsed || typeof parsed !== "object" || !parsed.settings) {
      throw new Error("Format JSON cockpit invalide.");
    }
    const base = createEmptyCockpitData(toLocalDateKey());
    const normalized: CockpitData = {
      settings: { ...base.settings, ...parsed.settings },
      impulse_decisions: Array.isArray(parsed.impulse_decisions)
        ? parsed.impulse_decisions
        : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      daily_logs: parsed.daily_logs ?? {},
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      weekly_reviews: parsed.weekly_reviews ?? {},
    };
    setData(normalized);
    if (userRef.current) {
      setSyncStatus("syncing");
      await pushAllToSupabase(userRef.current.id, normalized);
      setSyncStatus("synced");
      setLastSyncedAt(new Date().toISOString());
    }
  }, []);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) throw new Error("Supabase non configuré");
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signUpWithPassword = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) throw new Error("Supabase non configuré");
    const { data: res, error } = await client.auth.signUp({ email, password });
    if (error) throw error;
    if (!res.session) {
      return "Compte créé : vérifiez votre boîte mail pour confirmer l'inscription.";
    }
    return "Compte créé et connecté.";
  }, []);

  const signInWithMagicLink = useCallback(async (email: string) => {
    const client = getSupabaseClient();
    if (!client) throw new Error("Supabase non configuré");
    const { error } = await client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    await client.auth.signOut();
    setUser(null);
    setSyncStatus("auth_required");
  }, []);

  const forceRefreshRemote = useCallback(async () => {
    if (!userRef.current) return;
    await syncFromRemote(userRef.current.id);
  }, [syncFromRemote]);

  const currentLog = useMemo(
    () => data.daily_logs[selectedDate] ?? createEmptyDailyLog(selectedDate),
    [data.daily_logs, selectedDate]
  );

  const value: CockpitContextValue = {
    data,
    hydrated,
    selectedDate,
    setSelectedDate,
    todayKey,
    currentLog,
    syncStatus,
    lastSyncedAt,
    syncError,
    user,
    supabaseEnabled: isSupabaseConfigured,
    updateSettings,
    updateDailyLog,
    addImpulseDecision,
    resolveImpulseDecision,
    deleteImpulseDecision,
    addTransaction,
    deleteTransaction,
    addProject,
    updateProject,
    deleteProject,
    updateWeeklyAdjustment,
    loadDemoData,
    clearAllData,
    exportJson,
    importJson,
    signInWithPassword,
    signUpWithPassword,
    signInWithMagicLink,
    signOut,
    forceRefreshRemote,
  };

  return (
    <CockpitContext.Provider value={value}>{children}</CockpitContext.Provider>
  );
}

export function useCockpit() {
  const ctx = useContext(CockpitContext);
  if (!ctx) throw new Error("useCockpit must be used inside CockpitProvider");
  return ctx;
}
