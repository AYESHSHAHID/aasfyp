"use client";

import { useEffect, useState } from "react";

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
  const field = (label: string, key: "brandName" | "logoUrl" | "language" | "timezone" | "tone") => <label className="space-y-1"><span className="block text-xs font-semibold text-white">{label}</span><input value={config[key]} onChange={(event) => update(key, event.target.value)} disabled={!canEdit} className="w-full rounded-xl border border-white/10 bg-[#1b1b24]/80 px-3 py-2 text-xs text-white disabled:opacity-60" /></label>;
  const jsonField = (label: string, key: "rolePermissions" | "approvalPolicy" | "memoryRetention" | "voiceSettings" | "captionTemplates" | "ctaRules") => <label className="space-y-1"><span className="block text-xs font-semibold text-white">{label}</span><textarea key={`${key}-${message.includes("Configuration for") ? "loaded" : "initial"}`} defaultValue={jsonValue(config[key])} onBlur={(event) => updateJson(key, event.target.value)} disabled={!canEdit} rows={4} className="w-full rounded-xl border border-white/10 bg-[#1b1b24]/80 px-3 py-2 font-mono text-[11px] text-white disabled:opacity-60" /></label>;

  return <div className="space-y-6 pb-12">
    <div><h1 className="flex items-center gap-3 text-3xl font-extrabold tracking-tight text-white"><span className="material-symbols-outlined text-[#c4c0ff] text-[32px]">settings</span>Organization Settings</h1><p className="text-xs text-[#c7c4d8]">Branding, policies, integrations, memory retention, and voice behavior for this organization only.</p></div>
    <div className="glass-panel grid grid-cols-1 gap-5 p-6 md:grid-cols-2">{field("Brand name", "brandName")}{field("Logo URL", "logoUrl")}{field("Language", "language")}{field("Timezone", "timezone")}{field("Tone", "tone")}<label className="space-y-1"><span className="block text-xs font-semibold text-white">Allowed integrations</span><input value={config.allowedIntegrations.join(", ")} disabled={!canEdit} onChange={(event) => update("allowedIntegrations", event.target.value.split(",").map((item) => item.trim()).filter(Boolean))} className="w-full rounded-xl border border-white/10 bg-[#1b1b24]/80 px-3 py-2 text-xs text-white disabled:opacity-60" /></label></div>
    <div className="glass-panel grid grid-cols-1 gap-5 p-6 md:grid-cols-2">{jsonField("Role permissions", "rolePermissions")}{jsonField("Approval policy", "approvalPolicy")}{jsonField("Memory retention", "memoryRetention")}{jsonField("Voice settings", "voiceSettings")}{jsonField("Caption templates", "captionTemplates")}{jsonField("CTA rules", "ctaRules")}</div>
    <div className="flex items-center gap-4"><button onClick={save} disabled={!canEdit} className="rounded-xl bg-[#8781ff] px-5 py-2.5 text-xs font-bold text-[#100069] disabled:cursor-not-allowed disabled:opacity-50">Save organization settings</button><span className="text-xs text-[#c7c4d8]">{message}</span></div>
  </div>;
}
