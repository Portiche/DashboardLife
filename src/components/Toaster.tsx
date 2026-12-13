"use client";

import React, { useEffect, useState } from "react";
import { Check, Undo2 } from "lucide-react";

type ToastItem = { id: number; message: string; undo?: () => void; tone?: "good" | "bad" };

const EVENT = "cockpit:toast";

/** Affiche une notification brève, avec un bouton Annuler optionnel. */
export function toast(message: string, opts: { undo?: () => void; tone?: "good" | "bad" } = {}) {
  window.dispatchEvent(new CustomEvent<ToastItem>(EVENT, { detail: { id: Date.now() + Math.random(), message, ...opts } }));
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const onToast = (e: Event) => {
      const item = (e as CustomEvent<ToastItem>).detail;
      setItems((list) => [...list.slice(-2), item]);
      setTimeout(() => setItems((list) => list.filter((x) => x.id !== item.id)), item.undo ? 6000 : 3200);
    };
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
      {items.map((t) => (
        <div
          key={t.id}
          role="status"
          className="animate-pop pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border border-line-strong bg-surface-2/95 px-4 py-2.5 text-sm shadow-2xl backdrop-blur"
        >
          <span
            className={
              t.tone === "bad"
                ? "flex h-5 w-5 items-center justify-center rounded-full bg-bad/20 text-bad"
                : "flex h-5 w-5 items-center justify-center rounded-full bg-good/20 text-good"
            }
          >
            <Check className="h-3 w-3" strokeWidth={3} />
          </span>
          <span className="flex-1">{t.message}</span>
          {t.undo && (
            <button
              type="button"
              onClick={() => {
                t.undo?.();
                setItems((list) => list.filter((x) => x.id !== t.id));
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
            >
              <Undo2 className="h-3.5 w-3.5" /> Annuler
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
