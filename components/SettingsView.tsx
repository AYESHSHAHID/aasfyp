"use client";

import { useEffect, useState, useCallback, useRef } from "react";

type ProviderKey = {
  id: string;
  provider: string;
  label: string;
  maskedKey: string;
  modelOverride?: string;
  enabled: boolean;
  lastVerifiedAt?: string;
};

const PROVIDERS = [
  { value: "openai",    label: "OpenAI" },
  { value: "anthropic", label: "Anthropic" },
  { value: "gemini",    label: "Google Gemini" },
  { value: "groq",      label: "Groq" },
  { value: "mistral",   label: "Mistral" },
  { value: "together",  label: "Together AI" },
  { value: "fireworks", label: "Fireworks AI" },
  { value: "runway",    label: "Runway" },
  { value: "ollama",    label: "Ollama (local)" },
];

function KeyManager({ canEdit }: { canEdit: boolean }) {
  const [keys, setKeys] = useState<ProviderKey[]>([]);
  const [msg, setMsg] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ provider: "openai", apiKey: "", modelOverride: "" });
  const [saving, setSaving] = useState(false);

  const loadKeys = useCallback(async () => {
    try {
      const r = await fetch("/api/integrations/keys");
      const j = await r.json();
      if (r.ok) setKeys(j.data ?? []);
    } catch { /* silent */ }
  }, []);

  useEffect(() => { void loadKeys(); }, [loadKeys]);

  const handleSave = async () => {
    if (!form.apiKey.trim()) { setMsg("API key is required."); return; }
    setSaving(true); setMsg("");
    const r = await fetch("/api/integrations/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider: form.provider, apiKey: form.apiKey.trim(), modelOverride: form.modelOverride.trim() || undefined }),
    });
    const j = await r.json();
    if (r.ok) {
      setMsg("Key saved. Verifying in background…");
      setAdding(false);
      setForm({ provider: "openai", apiKey: "", modelOverride: "" });
      await loadKeys();
    } else {
      setMsg(j.error ?? "Could not save key.");
    }
    setSaving(false);
  };

  const handleToggle = async (provider: string, enabled: boolean) => {
    await fetch("/api/integrations/keys", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, enabled }),
    });
    await loadKeys();
  };

  const handleDelete = async (provider: string) => {
    if (!confirm(`Remove ${provider} key?`)) return;
    await fetch(`/api/integrations/keys?provider=${provider}`, { method: "DELETE" });
    await loadKeys();
  };

  return (
    <div className="soft-card rounded-2xl bg-white border border-purple-100 p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-[#22173e]">AI Provider Keys (BYOK)</h2>
          <p className="text-xs text-[#5b43ae]/70 mt-0.5">Keys are AES-256 encrypted. The inference engine auto-routes to the cheapest capable model.</p>
        </div>
        {canEdit && (
          <button
            onClick={() => setAdding((v) => !v)}
            className="rounded-xl bg-[#5b43ae] hover:bg-[#482896] px-4 py-2 text-xs font-bold text-white transition-all"
          >
            {adding ? "Cancel" : "+ Add key"}
          </button>
        )}
      </div>

      {adding && (
        <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="block text-xs font-bold text-[#22173e]">Provider</span>
              <select
                value={form.provider}
                onChange={(e) => setForm((f) => ({ ...f, provider: e.target.value }))}
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs text-[#22173e] focus:border-[#5b43ae] focus:outline-none"
              >
                {PROVIDERS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-bold text-[#22173e]">API Key</span>
              <input
                type="password"
                placeholder="sk-…"
                value={form.apiKey}
                onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs text-[#22173e] focus:border-[#5b43ae] focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-bold text-[#22173e]">Model override <span className="font-normal opacity-60">(optional)</span></span>
              <input
                placeholder="e.g. gpt-4o"
                value={form.modelOverride}
                onChange={(e) => setForm((f) => ({ ...f, modelOverride: e.target.value }))}
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs text-[#22173e] focus:border-[#5b43ae] focus:outline-none"
              />
            </label>
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-xl bg-[#5b43ae] hover:bg-[#482896] px-5 py-2 text-xs font-bold text-white transition-all disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save key"}
          </button>
        </div>
      )}

      {keys.length === 0 && !adding && (
        <p className="text-xs text-[#5b43ae]/60 py-2">No keys saved yet. Add at least one provider to enable the inference engine.</p>
      )}

      {keys.length > 0 && (
        <div className="divide-y divide-purple-100">
          {keys.map((k) => (
            <div key={k.id} className="flex items-center gap-3 py-3">
              <div className="flex-1 min-w-0">
                <span className="text-xs font-bold text-[#22173e]">{k.label}</span>
                {k.modelOverride && <span className="ml-2 text-[11px] text-[#5b43ae]/70">model: {k.modelOverride}</span>}
                <div className="text-[11px] text-[#5b43ae]/60 mt-0.5 flex items-center gap-2">
                  <span className="font-mono">{k.maskedKey}</span>
                  {k.lastVerifiedAt
                    ? <span className="text-green-600 font-semibold">✓ verified</span>
                    : <span className="text-amber-600">pending verification</span>}
                </div>
              </div>
              {canEdit && (
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => handleToggle(k.provider, !k.enabled)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${k.enabled ? "bg-green-100 text-green-700 hover:bg-green-200" : "bg-gray-100 text-gray-500 hover:bg-gray-200"}`}
                  >
                    {k.enabled ? "Enabled" : "Disabled"}
                  </button>
                  <button
                    onClick={() => handleDelete(k.provider)}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-semibold bg-red-50 text-red-600 hover:bg-red-100 transition-all"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {msg && <p className="text-xs text-[#5b43ae] font-medium">{msg}</p>}
    </div>
  );
}

// ─── Connector Settings (user.config.json) ───────────────────────────────────

type UserCfg = {
  database: Record<string, string>;
  social:   Record<string, string>;
  voice:    Record<string, string>;
  mcp:      Record<string, string>;
  calendar: Record<string, string>;
};

const MASKED = "********";

function isMasked(v: string) { return v === MASKED; }

function ConnectorSettings({ canEdit }: { canEdit: boolean }) {
  const [cfg, setCfg]       = useState<UserCfg | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg]       = useState("");
  // local draft — we keep a mutable ref so nested state updates stay in sync
  const draft = useRef<UserCfg | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/settings/user-config");
      const j = await r.json();
      if (r.ok) { setCfg(j.data); draft.current = j.data; }
    } catch { setMsg("Could not load connector config."); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const patch = (section: keyof UserCfg, key: string, value: string) => {
    setCfg((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [section]: { ...prev[section], [key]: value } };
      draft.current = next;
      return next;
    });
  };

  const save = async () => {
    if (!draft.current) return;
    setSaving(true); setMsg("");
    try {
      const r = await fetch("/api/settings/user-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft.current),
      });
      const j = await r.json();
      if (r.ok) { setCfg(j.data); draft.current = j.data; setMsg("Connector settings saved."); }
      else setMsg(j.error ?? "Save failed.");
    } catch { setMsg("Network error saving settings."); }
    setSaving(false);
  };

  const inp = (
    section: keyof UserCfg,
    key: string,
    label: string,
    opts: { placeholder?: string; type?: string; hint?: string } = {}
  ) => {
    const val = cfg?.[section]?.[key] ?? "";
    return (
      <label key={`${section}-${key}`} className="space-y-1">
        <span className="block text-xs font-bold text-[#22173e]">{label}</span>
        {opts.hint && <span className="block text-[11px] text-[#5b43ae]/60 -mt-0.5">{opts.hint}</span>}
        <input
          type={opts.type ?? "text"}
          placeholder={isMasked(val) ? "••••••••" : (opts.placeholder ?? "")}
          defaultValue={isMasked(val) ? "" : val}
          disabled={!canEdit}
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (v === "" && isMasked(val)) return; // keep existing secret
            patch(section, key, v === "" ? "" : v);
          }}
          className="w-full rounded-xl border border-purple-200 bg-purple-50/30 px-3.5 py-2.5 text-xs text-[#22173e] placeholder-[#b0a8c8] focus:border-[#5b43ae] focus:outline-none focus:ring-2 focus:ring-[#5b43ae]/20 transition-all disabled:opacity-60"
        />
      </label>
    );
  };

  if (!cfg) return <div className="text-xs text-[#5b43ae]/60 py-4">Loading connector settings…</div>;

  const sections: { title: string; desc: string; fields: React.ReactNode[] }[] = [
    {
      title: "Database",
      desc: "Override the default DATABASE_URL for this device. Leave blank to use the server environment variable.",
      fields: [
        inp("database", "url", "Database URL", {
          placeholder: "postgresql://user:pass@localhost:5432/aas",
          type: "password",
          hint: "Falls back to DATABASE_URL env var if blank.",
        }),
      ],
    },
    {
      title: "Social Platforms",
      desc: "Tokens for WhatsApp Business API and Instagram Graph API.",
      fields: [
        inp("social", "whatsappAccessToken",  "WhatsApp Access Token",    { type: "password", placeholder: "EAAxxxxx…" }),
        inp("social", "whatsappPhoneNumberId","WhatsApp Phone Number ID",  { placeholder: "123456789012345" }),
        inp("social", "instagramAccessToken", "Instagram Access Token",   { type: "password", placeholder: "EAAxxxxx…" }),
        inp("social", "instagramAccountId",   "Instagram Account ID",     { placeholder: "17841400008460056" }),
        inp("social", "metaAppId",            "Meta App ID",              { placeholder: "1234567890" }),
        inp("social", "metaAppSecret",        "Meta App Secret",          { type: "password" }),
      ],
    },
    {
      title: "Calendar OAuth",
      desc: "Google and Microsoft OAuth credentials for calendar sync.",
      fields: [
        inp("calendar", "googleClientId",         "Google Client ID",          { placeholder: "xxxx.apps.googleusercontent.com" }),
        inp("calendar", "googleClientSecret",      "Google Client Secret",      { type: "password" }),
        inp("calendar", "microsoftClientId",       "Microsoft Client ID",       { placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" }),
        inp("calendar", "microsoftClientSecret",   "Microsoft Client Secret",   { type: "password" }),
      ],
    },
    {
      title: "Voice (Local Device)",
      desc: "Paths to Whisper (STT) and Piper (TTS) binaries on this machine.",
      fields: [
        inp("voice", "whisperBin",   "Whisper binary path",   { placeholder: "C:\\whisper\\whisper.exe" }),
        inp("voice", "whisperModel", "Whisper model",         { placeholder: "base.en  or  path/to/model.bin" }),
        inp("voice", "piperBin",     "Piper binary path",     { placeholder: "C:\\piper\\piper.exe" }),
        inp("voice", "piperModel",   "Piper model path",      { placeholder: "C:\\piper\\models\\en_US-lessac-medium.onnx" }),
        inp("voice", "piperOutputDir","Piper output dir",     { placeholder: "./.tmp/tts" }),
      ],
    },
    {
      title: "MCP Server",
      desc: "Model Context Protocol server for external tool execution.",
      fields: [
        inp("mcp", "serverUrl", "MCP Server URL", { placeholder: "http://localhost:8080" }),
        inp("mcp", "apiKey",    "MCP API Key",    { type: "password" }),
      ],
    },
  ];

  return (
    <div className="space-y-5">
      {sections.map(({ title, desc, fields }) => (
        <div key={title} className="soft-card rounded-2xl bg-white border border-purple-100 p-6 shadow-sm">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#22173e]">{title}</h2>
            <p className="text-xs text-[#5b43ae]/70 mt-0.5">{desc}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {fields}
          </div>
        </div>
      ))}

      <div className="flex items-center gap-4">
        <button
          onClick={save}
          disabled={saving || !canEdit}
          className="rounded-xl bg-[#5b43ae] hover:bg-[#482896] px-6 py-2.5 text-xs font-bold text-white shadow-sm transition-all disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save connector settings"}
        </button>
        {msg && <span className="text-xs text-[#5b43ae] font-medium">{msg}</span>}
      </div>
    </div>
  );
}

type Config = {
  brandName: string;
  logoUrl: string;
  language: string;
  timezone: string;
  tone: string;
  allowedIntegrations: string[];
  rolePermissions: Record<string, unknown>;
  captionTemplates: unknown[];
  ctaRules: unknown[];
  approvalPolicy: Record<string, unknown>;
  memoryRetention: Record<string, unknown>;
  voiceSettings: Record<string, unknown>;
};

const emptyConfig: Config = {
  brandName: "", logoUrl: "", language: "en-US", timezone: "UTC", tone: "professional",
  allowedIntegrations: [], rolePermissions: {}, captionTemplates: [], ctaRules: [],
  approvalPolicy: {}, memoryRetention: {}, voiceSettings: {},
};

export default function SettingsView() {
  const [config, setConfig] = useState<Config>(emptyConfig);
  const [message, setMessage] = useState("Loading organization configuration...");
  const [canEdit, setCanEdit] = useState(false);

  useEffect(() => {
    fetch("/api/settings/config").then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not load configuration.");
      setConfig({ ...emptyConfig, ...result.data.config });
      setMessage(`Configuration for ${result.data.organizationId}`);
    }).catch((error) => setMessage(error.message));
    fetch("/api/auth").then(async (response) => {
      const result = await response.json().catch(() => null);
      setCanEdit(["owner", "admin"].includes(result?.data?.user?.role));
    }).catch(() => undefined);
  }, []);

  const update = <K extends keyof Config>(key: K, value: Config[K]) => setConfig((current) => ({ ...current, [key]: value }));
  const updateJson = (key: "rolePermissions" | "approvalPolicy" | "memoryRetention" | "voiceSettings" | "captionTemplates" | "ctaRules", value: string) => {
    try { update(key, JSON.parse(value)); } catch { setMessage(`${key} must contain valid JSON.`); }
  };
  const save = async () => {
    setMessage("Saving organization configuration...");
    const response = await fetch("/api/settings/config", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(config) });
    const result = await response.json().catch(() => null);
    setMessage(response.ok ? "Organization configuration saved." : result?.error ?? "Could not save configuration.");
    if (response.ok) setConfig({ ...emptyConfig, ...result.data.config });
  };
  const jsonValue = (value: unknown) => JSON.stringify(value, null, 2);
  const field = (label: string, key: "brandName" | "logoUrl" | "language" | "timezone" | "tone") => (
    <label className="space-y-1.5">
      <span className="block text-xs font-bold text-[#22173e]">{label}</span>
      <input
        value={config[key]}
        onChange={(event) => update(key, event.target.value)}
        disabled={!canEdit}
        className="w-full rounded-xl border border-purple-200 bg-purple-50/30 px-3.5 py-2.5 text-xs text-[#22173e] focus:border-[#5b43ae] focus:outline-none focus:ring-2 focus:ring-[#5b43ae]/20 transition-all disabled:opacity-60"
      />
    </label>
  );
  const jsonField = (label: string, key: "rolePermissions" | "approvalPolicy" | "memoryRetention" | "voiceSettings" | "captionTemplates" | "ctaRules") => (
    <label className="space-y-1.5">
      <span className="block text-xs font-bold text-[#22173e]">{label}</span>
      <textarea
        key={`${key}-${message.includes("Configuration for") ? "loaded" : "initial"}`}
        defaultValue={jsonValue(config[key])}
        onBlur={(event) => updateJson(key, event.target.value)}
        disabled={!canEdit}
        rows={4}
        className="w-full rounded-xl border border-purple-200 bg-purple-50/30 px-3.5 py-2.5 font-mono text-[11px] text-[#22173e] focus:border-[#5b43ae] focus:outline-none focus:ring-2 focus:ring-[#5b43ae]/20 transition-all disabled:opacity-60"
      />
    </label>
  );

  return (
    <div className="space-y-6 pb-12 max-w-5xl mx-auto">
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#22173e] via-[#2c1e4f] to-[#12082d] p-6 text-white shadow-xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-purple-200 backdrop-blur-sm">
          Administrative Control
        </span>
        <h1 className="mt-2 text-2xl lg:text-3xl font-display tracking-tight text-white flex items-center gap-2">
          Organization Settings
        </h1>
        <p className="mt-1 text-xs text-purple-200/80">
          Branding, policies, integrations, memory retention, and voice behavior for this organization.
        </p>
      </div>

      <div className="soft-card rounded-2xl bg-white border border-purple-100 grid grid-cols-1 gap-5 p-6 md:grid-cols-2 shadow-sm">
        {field("Brand name", "brandName")}
        {field("Logo URL", "logoUrl")}
        {field("Language", "language")}
        {field("Timezone", "timezone")}
        {field("Tone", "tone")}
        <label className="space-y-1.5">
          <span className="block text-xs font-bold text-[#22173e]">Allowed integrations</span>
          <input
            value={config.allowedIntegrations.join(", ")}
            disabled={!canEdit}
            onChange={(event) => update("allowedIntegrations", event.target.value.split(",").map((item) => item.trim()).filter(Boolean))}
            className="w-full rounded-xl border border-purple-200 bg-purple-50/30 px-3.5 py-2.5 text-xs text-[#22173e] focus:border-[#5b43ae] focus:outline-none focus:ring-2 focus:ring-[#5b43ae]/20 transition-all disabled:opacity-60"
          />
        </label>
      </div>

      <div className="soft-card rounded-2xl bg-white border border-purple-100 grid grid-cols-1 gap-5 p-6 md:grid-cols-2 shadow-sm">
        {jsonField("Role permissions", "rolePermissions")}
        {jsonField("Approval policy", "approvalPolicy")}
        {jsonField("Memory retention", "memoryRetention")}
        {jsonField("Voice settings", "voiceSettings")}
        {jsonField("Caption templates", "captionTemplates")}
        {jsonField("CTA rules", "ctaRules")}
      </div>

      <div className="flex items-center gap-4">
        <button
          onClick={save}
          disabled={!canEdit}
          className="rounded-xl bg-[#5b43ae] hover:bg-[#482896] px-6 py-2.5 text-xs font-bold text-white shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-50"
        >
          Save organization settings
        </button>
        <span className="text-xs text-[#5b43ae] font-medium">{message}</span>
      </div>

      <KeyManager canEdit={canEdit} />
      <ConnectorSettings canEdit={canEdit} />
    </div>
  );
}
