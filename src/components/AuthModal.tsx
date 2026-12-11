"use client";

import React, { useState } from "react";
import { Cloud, LogOut, Mail, ShieldCheck, X } from "lucide-react";
import { useCockpit } from "@/context/CockpitContext";

export function AuthModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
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

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    setError(null);
    try {
      if (mode === "signin") {
        await signInWithPassword(email, password);
        onClose();
      } else if (mode === "signup") {
        const msg = await signUpWithPassword(email, password);
        setMessage(msg);
      } else {
        await signInWithMagicLink(email);
        setMessage("Lien magique envoyé ! Ouvrez le mail sur cet appareil.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur d'authentification");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#1E2638] bg-[#121722] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[#1E2638] pb-3">
          <div className="flex items-center gap-2">
            <Cloud className="h-4.5 w-4.5 text-sky-400" />
            <h2 className="text-base font-semibold text-slate-100">
              Synchro Multi-Appareils (Supabase)
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#8B9BB4] hover:bg-[#1E2638] hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!supabaseEnabled ? (
          <div className="space-y-3 text-xs leading-relaxed text-[#8B9BB4]">
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200">
              Les variables <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> et{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> ne sont pas
              encore définies.
            </p>
            <p>
              L&apos;application fonctionne parfaitement en <strong>Mode Local</strong> dans ce
              navigateur. Pour activer la synchronisation temps réel entre ordinateur et iPhone
              (0 €), suivez les 3 étapes du fichier <code className="font-mono">README.md</code>.
            </p>
          </div>
        ) : user ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Connecté en tant que {user.email}
              </div>
              <p className="mt-1 text-emerald-300/80">
                Statut : {syncStatus === "synced" ? "Synchronisé en temps réel" : syncStatus}
                {lastSyncedAt &&
                  ` · Dernier push : ${new Date(lastSyncedAt).toLocaleTimeString("fr-FR")}`}
              </p>
              {syncError && <p className="mt-1 text-rose-300">{syncError}</p>}
            </div>

            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
            >
              <LogOut className="h-4 w-4" />
              Se déconnecter
            </button>
          </div>
        ) : (
          <div>
            <div className="mb-3 grid grid-cols-3 gap-1 rounded-xl border border-[#1E2638] bg-[#0B0E14] p-1 text-xs">
              <button
                type="button"
                onClick={() => setMode("signin")}
                className={`rounded-lg py-1.5 font-medium ${
                  mode === "signin" ? "bg-sky-500/20 text-sky-300" : "text-[#8B9BB4]"
                }`}
              >
                Connexion
              </button>
              <button
                type="button"
                onClick={() => setMode("signup")}
                className={`rounded-lg py-1.5 font-medium ${
                  mode === "signup" ? "bg-sky-500/20 text-sky-300" : "text-[#8B9BB4]"
                }`}
              >
                Créer compte
              </button>
              <button
                type="button"
                onClick={() => setMode("magic")}
                className={`rounded-lg py-1.5 font-medium ${
                  mode === "magic" ? "bg-sky-500/20 text-sky-300" : "text-[#8B9BB4]"
                }`}
              >
                Lien magique
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
              <div>
                <label className="block text-xs text-[#8B9BB4]">Email personnel</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vous@exemple.com"
                  className="mt-1 w-full rounded-lg border border-[#1E2638] bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500/60"
                />
              </div>

              {mode !== "magic" && (
                <div>
                  <label className="block text-xs text-[#8B9BB4]">Mot de passe</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="mt-1 w-full rounded-lg border border-[#1E2638] bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500/60"
                  />
                </div>
              )}

              {error && (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-xs text-rose-300">
                  {error}
                </p>
              )}
              {message && (
                <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-xs text-emerald-300">
                  {message}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-[#0B0E14] transition hover:bg-sky-400 disabled:opacity-60"
              >
                {mode === "magic" && <Mail className="h-4 w-4" />}
                {loading
                  ? "Chargement..."
                  : mode === "signin"
                    ? "Se connecter"
                    : mode === "signup"
                      ? "Créer mon accès solo"
                      : "Envoyer un lien magique"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
