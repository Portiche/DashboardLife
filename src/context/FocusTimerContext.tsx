"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useCockpit } from "./CockpitContext";

type TimerState = {
  durationMin: number;
  /** Timestamp de fin quand le minuteur tourne. */
  endAt: number | null;
  /** Secondes restantes quand il est en pause. */
  pausedLeft: number | null;
  dateKey: string | null;
};

type FocusTimerValue = {
  durationMin: number;
  secondsLeft: number;
  running: boolean;
  started: boolean;
  setDuration: (min: number) => void;
  start: (dateKey: string) => void;
  pause: () => void;
  reset: () => void;
  finishNow: () => void;
};

const FocusTimerContext = createContext<FocusTimerValue | null>(null);

function chime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [880, 1320].forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq;
      o.type = "sine";
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.6);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.18);
      o.stop(ctx.currentTime + i * 0.18 + 0.65);
    });
  } catch {
    // audio indisponible : silencieux
  }
}

export function FocusTimerProvider({ children }: { children: React.ReactNode }) {
  const { data, updateDailyLog } = useCockpit();
  const defaultMin = data.settings.timer_default_minutes || 45;

  const [state, setState] = useState<TimerState>({
    durationMin: defaultMin,
    endAt: null,
    pausedLeft: null,
    dateKey: null,
  });
  const [now, setNow] = useState(0);
  const completingRef = useRef(false);

  const running = state.endAt !== null;
  const secondsLeft = running
    ? Math.max(0, Math.round((state.endAt! - now) / 1000))
    : state.pausedLeft ?? state.durationMin * 60;

  const logMinutes = useCallback(
    (dateKey: string, minutes: number) => {
      if (minutes <= 0) return;
      updateDailyLog(dateKey, (log) => ({
        ...log,
        project_block_done: true,
        project_block_minutes: (log.project_block_minutes || 0) + minutes,
      }));
    },
    [updateDailyLog]
  );

  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [running]);

  // Fin du minuteur
  useEffect(() => {
    if (!running || now === 0 || now < state.endAt! || completingRef.current) return;
    completingRef.current = true;
    const dateKey = state.dateKey;
    const minutes = state.durationMin;
    queueMicrotask(() => {
      setState((s) => ({ ...s, endAt: null, pausedLeft: null, dateKey: null }));
      if (dateKey) logMinutes(dateKey, minutes);
      chime();
      completingRef.current = false;
    });
  }, [now, running, state.endAt, state.dateKey, state.durationMin, logMinutes]);

  // Titre d'onglet pendant une session
  useEffect(() => {
    if (!running) return;
    const prev = document.title;
    const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
    const ss = String(secondsLeft % 60).padStart(2, "0");
    document.title = `${mm}:${ss} · Focus`;
    return () => {
      document.title = prev;
    };
  }, [running, secondsLeft]);

  const value: FocusTimerValue = {
    durationMin: state.durationMin,
    secondsLeft,
    running,
    started: running || state.pausedLeft !== null,
    setDuration: (min) =>
      setState({ durationMin: min, endAt: null, pausedLeft: null, dateKey: null }),
    start: (dateKey) => {
      const left = state.pausedLeft ?? state.durationMin * 60;
      const t = Date.now();
      setNow(t);
      setState((s) => ({ ...s, endAt: t + left * 1000, pausedLeft: null, dateKey: s.dateKey ?? dateKey }));
    },
    pause: () => setState((s) => ({ ...s, endAt: null, pausedLeft: secondsLeft })),
    reset: () => setState((s) => ({ ...s, endAt: null, pausedLeft: null, dateKey: null })),
    finishNow: () => {
      const elapsed = Math.round((state.durationMin * 60 - secondsLeft) / 60);
      if (state.dateKey) logMinutes(state.dateKey, Math.max(1, elapsed));
      setState((s) => ({ ...s, endAt: null, pausedLeft: null, dateKey: null }));
    },
  };

  return <FocusTimerContext.Provider value={value}>{children}</FocusTimerContext.Provider>;
}

export function useFocusTimer() {
  const ctx = useContext(FocusTimerContext);
  if (!ctx) throw new Error("useFocusTimer must be used inside FocusTimerProvider");
  return ctx;
}
