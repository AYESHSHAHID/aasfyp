"use client";

import { FormEvent, useState } from "react";

type AuthScreenProps = {
  onAuthenticated: () => void;
};

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
    <main className="relative z-10 flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute -left-32 -top-32 h-[50vw] w-[50vw] rounded-full bg-[#8781ff]/10 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-[60vw] w-[60vw] rounded-full bg-[#00e3fd]/5 blur-[150px]" />
      <section className="glass-panel relative w-full max-w-md space-y-7 rounded-2xl p-8 shadow-2xl">
        <header className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-[#2a2933]">
            <span className="material-symbols-outlined text-2xl text-[#c4c0ff]">blur_on</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">AAS</h1>
          <p className="mt-2 text-sm text-[#c7c4d8]">
            {mode === "login" ? "Access the Executive Suite" : "Create your organization workspace"}
          </p>
        </header>

        <div className="flex rounded-xl border border-white/10 bg-[#1b1b24] p-1">
          {(["login", "register"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setMode(option);
                setError("");
              }}
              className={`flex-1 rounded-lg py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
                mode === option ? "bg-[#35343e] text-white" : "text-[#c7c4d8] hover:text-white"
              }`}
            >
              {option === "login" ? "Log in" : "Sign up"}
            </button>
          ))}
        </div>

        <form className="space-y-4" onSubmit={submit}>
          {mode === "register" && (
            <>
              <label className="block space-y-1.5 text-xs text-[#c7c4d8]">
                <span>Your name</span>
                <input
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  className="w-full rounded-lg border border-white/10 bg-[#0e0d16] px-4 py-3 text-sm text-white outline-none focus:border-[#c4c0ff]"
                />
              </label>
              <label className="block space-y-1.5 text-xs text-[#c7c4d8]">
                <span>Organization name</span>
                <input
                  autoComplete="organization"
                  value={organizationName}
                  onChange={(event) => setOrganizationName(event.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-lg border border-white/10 bg-[#0e0d16] px-4 py-3 text-sm text-white outline-none focus:border-[#c4c0ff]"
                />
              </label>
            </>
          )}
          <label className="block space-y-1.5 text-xs text-[#c7c4d8]">
            <span>Email address</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              className="w-full rounded-lg border border-white/10 bg-[#0e0d16] px-4 py-3 text-sm text-white outline-none focus:border-[#c4c0ff]"
            />
          </label>
          <label className="block space-y-1.5 text-xs text-[#c7c4d8]">
            <span>Password</span>
            <input
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              minLength={12}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              className="w-full rounded-lg border border-white/10 bg-[#0e0d16] px-4 py-3 text-sm text-white outline-none focus:border-[#c4c0ff]"
            />
            <span className="block text-[11px] text-[#918fa1]">Use at least 12 characters.</span>
          </label>
          {error && <p role="alert" className="rounded-lg border border-[#ffb4ab]/30 bg-[#93000a]/20 p-3 text-xs text-[#ffb4ab]">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#8781ff] py-3.5 text-xs font-bold uppercase tracking-wider text-[#100069] transition-colors hover:bg-[#c4c0ff] disabled:cursor-wait disabled:opacity-60"
          >
            {submitting ? "Please wait..." : mode === "login" ? "Continue" : "Create account"}
          </button>
        </form>
      </section>
    </main>
  );
}
