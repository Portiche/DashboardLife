"use client";

import React, { useState } from "react";
import { LogOut, Mail, ShieldCheck } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";
import { isLegacySchemaDetected } from "@/lib/storage";
import { Button, Field, inputClass, Modal, Segmented } from "./ui";

export function AuthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const {
    supabaseEnabled,
    user,
    syncStatus,
    syncError,
    lastSyncedAt,
    signInWithPassword,
    signUpWithPassword,
    signInWithMagicLink,
    signOut,
  } = useCockpit();

  const [mode, setMode] = useState<"signin" | "signup" | "magic">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    setError(null);
    try {
      if (mode === "signin") {
        await signInWithPassword(email, password);
        onClose();
      } else if (mode === "signup") {
        setMessage(await signUpWithPassword(email, password));
      } else {
        await signInWithMagicLink(email);
        setMessage("Lien envoyé ! Ouvre l'e-mail sur cet appareil.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur d'authentification");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Synchronisation" subtitle="Retrouve tes données sur ordinateur et iPhone." size="sm">
      {!supabaseEnabled ? (
        <div className="space-y-3 text-sm leading-relaxed text-muted">
          <p>
            L&apos;app fonctionne en <span className="text-ink">mode local</span> : tes données restent dans ce navigateur.
          </p>
          <p>
            Pour synchroniser plusieurs appareils, renseigne <code className="font-mono text-xs text-ink">NEXT_PUBLIC_SUPABASE_URL</code> et{" "}
            <code className="font-mono text-xs text-ink">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (voir le README).
          </p>
        </div>
      ) : user ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-good/30 bg-good/[0.07] p-4 text-sm">
            <p className="flex items-center gap-2 font-medium text-good">
              <ShieldCheck className="h-4 w-4" /> {user.email}
            </p>
            <p className="mt-1 text-xs text-muted">
              {syncStatus === "synced" ? "Synchronisé" : syncStatus}
              {lastSyncedAt && ` · dernière synchro ${new Date(lastSyncedAt).toLocaleTimeString("fr-FR")}`}
            </p>
            {syncError && <p className="mt-2 text-xs text-bad">{syncError}</p>}
          </div>
          {isLegacySchemaDetected() && (
            <p className="rounded-xl border border-warn/30 bg-warn/[0.07] p-3 text-xs leading-relaxed text-warn">
              Ta base Supabase n&apos;a pas encore les nouvelles colonnes (intention, victoire, gratitude…). Elles restent
              enregistrées sur cet appareil. Lance <code className="font-mono">supabase/migrations/002_v2_discipline.sql</code> dans
              le SQL Editor pour les synchroniser.
            </p>
          )}
          <Button variant="danger" className="w-full" onClick={() => void signOut()}>
            <LogOut className="h-4 w-4" /> Se déconnecter
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <Segmented
            className="w-full"
            value={mode}
            onChange={setMode}
            options={[
              { value: "signin", label: "Connexion" },
              { value: "signup", label: "Créer un compte" },
              { value: "magic", label: "Lien magique" },
            ]}
          />
          <form onSubmit={(e) => void submit(e)} className="space-y-3">
            <Field label="E-mail">
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="toi@exemple.com" className={inputClass} />
            </Field>
            {mode !== "magic" && (
              <Field label="Mot de passe">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className={inputClass}
                />
              </Field>
            )}
            {error && <p className="rounded-lg border border-bad/30 bg-bad/10 p-2.5 text-xs text-bad">{error}</p>}
            {message && <p className="rounded-lg border border-good/30 bg-good/10 p-2.5 text-xs text-good">{message}</p>}
            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
              {mode === "magic" && <Mail className="h-4 w-4" />}
              {loading ? "Chargement…" : mode === "signin" ? "Se connecter" : mode === "signup" ? "Créer mon compte" : "Recevoir un lien"}
            </Button>
          </form>
        </div>
      )}
    </Modal>
  );
}
