"use client";

import { useEffect, useRef, useState } from "react";

type Memory = { id: string; vaultPath: string; title: string; heading?: string; matchedContent?: string; tags?: string[] };
type Rule = { id: number; rule: string; category: string; active: boolean };

export default function MemoryHubView() {
  const [query, setQuery] = useState("");
  const [memories, setMemories] = useState<Memory[]>([]);
  const [status, setStatus] = useState("Loading vault memory...");
  const [newRule, setNewRule] = useState("");
  const [rules, setRules] = useState<Rule[]>([
    { id: 1, rule: "Always format executive summaries with key decision bullet points and ROI metrics first.", category: "Tone & Style", active: true },
    { id: 2, rule: "Prioritize legal merger communications and send instant alert if urgent tag is present.", category: "Comms Priority", active: true },
    { id: 3, rule: "Automatically schedule social media posts during peak engagement hours (10 AM & 4 PM EST).", category: "Social Automation", active: true },
  ]);
  const directoryInput = useRef<HTMLInputElement>(null);
  const zipInput = useRef<HTMLInputElement>(null);

  const loadMemories = async (term = query) => {
    setStatus("Searching vault...");
    const response = await fetch(`/api/memory${term.trim() ? `?q=${encodeURIComponent(term.trim())}` : ""}`);
    const payload = await response.json().catch(() => null);
    if (!response.ok) { setStatus(payload?.error ?? "Memory service unavailable."); return; }
    setMemories(payload.data ?? []);
    setStatus(`${payload.data?.length ?? 0} notes found`);
  };

  useEffect(() => { void loadMemories(""); }, []);

  const importFiles = async (files: File[]) => {
    if (!files.length) return;
    setStatus("Importing Markdown vault...");
    const form = new FormData();
    const paths = files.map((file) => (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name);
    files.forEach((file) => form.append("files", file));
    form.append("paths", JSON.stringify(paths));
    const response = await fetch("/api/memory/import", { method: "POST", headers: { "idempotency-key": crypto.randomUUID() }, body: form });
    const payload = await response.json().catch(() => null);
    setStatus(response.ok ? `Imported ${payload?.data?.count ?? 0} notes` : payload?.error ?? "Import failed.");
    if (response.ok) void loadMemories();
  };

  const importZip = async (file?: File) => {
    if (!file) return;
    const form = new FormData();
    form.append("zip", file);
    setStatus("Importing ZIP vault...");
    const response = await fetch("/api/memory/import", { method: "POST", headers: { "idempotency-key": crypto.randomUUID() }, body: form });
    const payload = await response.json().catch(() => null);
    setStatus(response.ok ? `Imported ${payload?.data?.count ?? 0} notes` : payload?.error ?? "Import failed.");
    if (response.ok) void loadMemories();
  };

  const exportNote = async (path?: string) => {
    const response = await fetch(`/api/memory/export${path ? `?path=${encodeURIComponent(path)}` : ""}`);
    if (!response.ok) { setStatus("Export failed."); return; }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await response.blob());
    link.download = path ? path.split("/").pop() || "memory.md" : "aas-memory-export.json";
    link.click();
    URL.revokeObjectURL(link.href);
    setStatus(path ? `Exported ${path}` : "Exported vault metadata");
  };

  const addRule = () => {
    if (!newRule.trim()) return;
    setRules((previous) => [...previous, { id: Date.now(), rule: newRule, category: "Custom Directive", active: true }]);
    setNewRule("");
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-extrabold tracking-tight text-white"><span className="material-symbols-outlined text-[#8781ff] text-[32px]">psychology</span>AAS Memory &amp; Rules Hub</h1>
          <p className="text-xs text-[#c7c4d8]">Private Markdown memory, indexed per organization in PostgreSQL.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={directoryInput} className="hidden" type="file" multiple accept=".md,text/markdown" onChange={(event) => void importFiles(Array.from(event.target.files ?? []))} />
          <input ref={zipInput} className="hidden" type="file" accept=".zip,application/zip" onChange={(event) => void importZip(event.target.files?.[0])} />
          <button onClick={() => { directoryInput.current?.setAttribute("webkitdirectory", ""); directoryInput.current?.click(); }} className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold text-white hover:bg-white/10">Import folder</button>
          <button onClick={() => zipInput.current?.click()} className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold text-white hover:bg-white/10">Import ZIP</button>
          <button onClick={() => void exportNote()} className="rounded-lg bg-[#8781ff] px-4 py-2 text-xs font-bold text-[#100069] hover:bg-[#c4c0ff]">Export vault</button>
        </div>
      </div>

      <div className="glass-panel p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === "Enter" && void loadMemories()} placeholder="Search notes, headings, tags, or body..." className="flex-1 rounded-xl border border-white/10 bg-[#1b1b24]/80 px-4 py-3 text-sm text-white placeholder-[#c7c4d8]/50 focus:border-[#8781ff] focus:outline-none" />
          <button onClick={() => void loadMemories()} className="rounded-xl bg-[#00e3fd] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#06141a]">Search memory</button>
        </div>
        <p className="mt-3 text-xs text-[#c7c4d8]">{status}</p>
        <div className="mt-4 space-y-3">
          {memories.map((memory) => <div key={memory.id} className="rounded-xl border border-white/10 bg-[#1b1b24]/40 p-4"><div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div><h2 className="text-sm font-bold text-white">{memory.title}</h2><p className="mt-1 text-xs text-[#bdf4ff]">{memory.vaultPath}{memory.heading ? `  /  ${memory.heading}` : ""}</p></div><button onClick={() => void exportNote(memory.vaultPath)} className="self-start text-xs font-semibold text-[#c4c0ff] hover:text-white">Export note</button></div>{memory.matchedContent && <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#c7c4d8]">{memory.matchedContent}</p>}{!!memory.tags?.length && <div className="mt-3 flex flex-wrap gap-2">{memory.tags.map((tag) => <span key={tag} className="rounded bg-[#8781ff]/20 px-2 py-1 text-[10px] font-semibold text-[#c4c0ff]">#{tag}</span>)}</div>}</div>)}
        </div>
      </div>

      <div className="glass-panel p-6"><h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white"><span className="material-symbols-outlined text-[#00e3fd]">add_circle</span>Add Executive Memory Directive</h2><div className="flex flex-col gap-3 sm:flex-row"><input value={newRule} onChange={(event) => setNewRule(event.target.value)} onKeyDown={(event) => event.key === "Enter" && addRule()} placeholder="e.g., Always summarize board meetings into 3 actionable bullet points..." className="flex-grow rounded-xl border border-white/10 bg-[#1b1b24]/80 px-4 py-2.5 text-xs text-white placeholder-[#c7c4d8]/50 focus:border-[#8781ff] focus:outline-none" /><button onClick={addRule} className="rounded-xl bg-[#8781ff] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#100069]">Save Rule</button></div></div>

      <div className="glass-panel space-y-4 p-6"><h2 className="flex items-center gap-2 text-base font-bold text-white"><span className="material-symbols-outlined text-[#c4c0ff]">verified</span>Active Memory Rules ({rules.length})</h2>{rules.map((rule) => <div key={rule.id} className="flex flex-col items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#1b1b24]/40 p-4 sm:flex-row sm:items-center"><div><span className="rounded bg-[#8781ff]/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#c4c0ff]">{rule.category}</span><p className="mt-1 text-xs leading-relaxed text-white">{rule.rule}</p></div><label className="toggle-switch"><input type="checkbox" checked={rule.active} onChange={() => setRules((previous) => previous.map((item) => item.id === rule.id ? { ...item, active: !item.active } : item))} /><span className="slider"></span></label></div>)}</div>
    </div>
  );
}
