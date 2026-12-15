"use client";

import { FormEvent, useEffect, useState } from "react";
import { Mail, Lock, User, Building, ArrowRight, AlertCircle, ShieldCheck, ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type AuthScreenProps = {
  onAuthenticated: () => void;
  onBackToWebsite?: () => void;
};

export default function AuthScreen({ onAuthenticated, onBackToWebsite }: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlError = params.get("error");
      if (urlError) {
        if (urlError === "google_auth_failed") {
          setError("Google sign-in could not be completed. Please check your Google provider settings.");
        } else {
          setError(decodeURIComponent(urlError));
        }
      }
    }
  }, []);

  async function handleGoogleSignIn() {
    setError("");
    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (oauthError) throw oauthError;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to initiate Google sign in.");
      setSubmitting(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          email,
          password,
          ...(mode === "register" ? { name, organizationName } : {}),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Authentication failed.");
      onAuthenticated();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative z-10 flex min-h-screen items-center justify-center overflow-hidden px-4 py-12 bg-[#f9f7ff]">
      {/* Subtle Ambient Radial Lighting */}
      <div className="pointer-events-none absolute -top-32 -right-32 w-[550px] h-[550px] rounded-full border border-purple-900/[0.04]" />
      <div className="pointer-events-none absolute -top-16 -right-16 w-[420px] h-[420px] rounded-full border border-purple-900/[0.04]" />

      <section className="relative w-full max-w-md p-8 md:p-10 rounded-3xl bg-[#12082d] text-white shadow-2xl border border-white/10 overflow-hidden">
        {/* Top Back Link */}
        {onBackToWebsite && (
          <button
            onClick={onBackToWebsite}
            className="mb-6 flex items-center gap-1.5 text-xs text-purple-200/70 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Research Showcase</span>
          </button>
        )}

        {/* Brand & Title */}
        <header className="text-center mb-6">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#5b43ae] text-white text-xs font-black shadow-md shadow-purple-950/40">
            AAS
          </div>
          <h1 className="text-2xl md:text-3xl font-display font-normal tracking-tight text-white">
            Autonomous AI Suite
          </h1>
          <p className="mt-2 text-xs text-purple-200/70 font-normal">
            {mode === "login"
              ? "Sign in to access your executive workspace"
              : "Provision your organization & autonomous agents"}
          </p>
        </header>

        {/* Google OAuth Button */}
        <div className="mb-6">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={submitting}
            className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-full bg-white hover:bg-slate-50 text-[#21173d] text-xs font-bold transition-all shadow-md hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="flex items-center gap-3 my-5">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-[10px] font-bold tracking-widest text-purple-200/50 uppercase">OR EMAIL</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex rounded-full border border-white/10 bg-white/[0.04] p-1 mb-6">
          {(["login", "register"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setMode(option);
                setError("");
              }}
              className={`flex-1 rounded-full py-2 text-xs font-semibold tracking-wide transition-all ${mode === option
                  ? "bg-[#5b43ae] text-white shadow-sm"
                  : "text-purple-200/60 hover:text-white"
                }`}
            >
              {option === "login" ? "Sign In" : "Sign Up"}
            </button>
          ))}
        </div>

        {/* Form */}
        <form className="space-y-4" onSubmit={submit}>
          {mode === "register" && (
            <>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-purple-200/80 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-purple-400" /> Full Name
                </label>
                <input
                  autoComplete="name"
                  placeholder="e.g. Alex Mercer"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2.5 text-xs text-white placeholder-purple-200/40 outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-purple-200/80 flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-purple-400" /> Organization Name
                </label>
                <input
                  autoComplete="organization"
                  placeholder="e.g. Acme Ventures (Optional)"
                  value={organizationName}
                  onChange={(event) => setOrganizationName(event.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2.5 text-xs text-white placeholder-purple-200/40 outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition-all"
                />
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-purple-200/80 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-purple-400" /> Email Address
            </label>
            <input
              type="email"
              autoComplete="email"
              placeholder="alex@acme.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2.5 text-xs text-white placeholder-purple-200/40 outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition-all"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="text-[11px] font-semibold text-purple-200/80 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-purple-400" /> Password
              </label>
              <span className="text-[10px] text-purple-300/50">Min. 8 characters</span>
            </div>
            <input
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              minLength={8}
              placeholder="••••••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2.5 text-xs text-white placeholder-purple-200/40 outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition-all"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-2 rounded-full bg-[#5b43ae] hover:bg-[#4d379a] py-3 text-xs font-semibold tracking-wide text-white shadow-md shadow-purple-950/40 transition-all flex items-center justify-center gap-2 disabled:cursor-wait disabled:opacity-60 cursor-pointer"
          >
            {submitting ? (
              <span>Authenticating...</span>
            ) : (
              <>
                <span>{mode === "login" ? "Enter Executive Suite" : "Create Workspace"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </form>

        <footer className="mt-8 pt-4 border-t border-white/10 text-center">
          <div className="flex items-center justify-center gap-1.5 text-[10px] text-purple-200/60 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>End-to-End Enterprise Role & Scope Isolation</span>
          </div>
        </footer>
      </section>
    </main>
  );
}