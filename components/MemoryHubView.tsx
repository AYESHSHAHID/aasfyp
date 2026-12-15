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
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#22173e] via-[#2c1e4f] to-[#12082d] p-6 text-white shadow-xl">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-purple-200 backdrop-blur-sm">
              Knowledge & Governance
            </span>
            <h1 className="mt-2 text-2xl lg:text-3xl font-display tracking-tight text-white flex items-center gap-2">
              AAS Memory &amp; Rules Hub
            </h1>
            <p className="mt-1 text-xs text-purple-200/80">
              Private Markdown memory and executive directives, indexed per organization in PostgreSQL.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input ref={directoryInput} className="hidden" type="file" multiple accept=".md,text/markdown" onChange={(event) => void importFiles(Array.from(event.target.files ?? []))} />
            <input ref={zipInput} className="hidden" type="file" accept=".zip,application/zip" onChange={(event) => void importZip(event.target.files?.[0])} />
            <button onClick={() => { directoryInput.current?.setAttribute("webkitdirectory", ""); directoryInput.current?.click(); }} className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20 transition-all">Import folder</button>
            <button onClick={() => zipInput.current?.click()} className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20 transition-all">Import ZIP</button>
            <button onClick={() => void exportNote()} className="rounded-xl bg-[#5b43ae] hover:bg-[#482896] px-4 py-2 text-xs font-bold text-white shadow-md transition-all">Export vault</button>
          </div>
        </div>
      </div>

      {/* Search & Vault Notes */}
      <div className="soft-card rounded-2xl bg-white p-6 shadow-sm border border-purple-100">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && void loadMemories()}
            placeholder="Search notes, headings, tags, or body..."
            className="flex-1 rounded-xl border border-purple-200 bg-purple-50/30 px-4 py-3 text-sm text-[#22173e] placeholder-purple-300 focus:border-[#5b43ae] focus:outline-none focus:ring-2 focus:ring-[#5b43ae]/20 transition-all"
          />
          <button
            onClick={() => void loadMemories()}
            className="rounded-xl bg-[#5b43ae] hover:bg-[#482896] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition-colors"
          >
            Search memory
          </button>
        </div>
        <p className="mt-3 text-xs text-[#5b43ae] font-medium">{status}</p>

        <div className="mt-4 space-y-3">
          {memories.map((memory) => (
            <div key={memory.id} className="rounded-xl border border-purple-100 bg-[#faf9fc] p-4 hover:border-purple-200 transition-all">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#22173e]">{memory.title}</h2>
                  <p className="mt-1 text-xs text-[#5b43ae] font-medium">
                    {memory.vaultPath}{memory.heading ? ` / ${memory.heading}` : ""}
                  </p>
                </div>
                <button
                  onClick={() => void exportNote(memory.vaultPath)}
                  className="self-start text-xs font-semibold text-[#5b43ae] hover:text-[#482896]"
                >
                  Export note
                </button>
              </div>
              {memory.matchedContent && (
                <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#564f68]">
                  {memory.matchedContent}
                </p>
              )}
              {!!memory.tags?.length && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {memory.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-purple-100 px-2.5 py-0.5 text-[10px] font-semibold text-[#5b43ae]">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
          {memories.length === 0 && (
            <p className="text-xs text-muted-foreground py-4 text-center">No notes found matching your criteria.</p>
          )}
        </div>
      </div>

      {/* Add Executive Directive */}
      <div className="soft-card rounded-2xl bg-white p-6 shadow-sm border border-purple-100">
        <h2 className="mb-3 text-sm font-bold text-[#22173e] flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#5b43ae]" />
          Add Executive Memory Directive
        </h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={newRule}
            onChange={(event) => setNewRule(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && addRule()}
            placeholder="e.g., Always summarize board meetings into 3 actionable bullet points with ROI metrics..."
            className="flex-grow rounded-xl border border-purple-200 bg-purple-50/30 px-4 py-2.5 text-xs text-[#22173e] placeholder-purple-300 focus:border-[#5b43ae] focus:outline-none focus:ring-2 focus:ring-[#5b43ae]/20 transition-all"
          />
          <button
            onClick={addRule}
            className="rounded-xl bg-[#5b43ae] hover:bg-[#482896] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition-colors"
          >
            Save Rule
          </button>
        </div>
      </div>

      {/* Active Rules */}
      <div className="soft-card rounded-2xl bg-white p-6 shadow-sm border border-purple-100 space-y-4">
        <h2 className="text-base font-bold text-[#22173e] flex items-center gap-2">
          <span>Active Memory Rules ({rules.length})</span>
        </h2>
        {rules.map((rule) => (
          <div key={rule.id} className="flex flex-col items-start justify-between gap-3 rounded-xl border border-purple-100 bg-[#faf9fc] p-4 sm:flex-row sm:items-center">
            <div>
              <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#5b43ae]">
                {rule.category}
              </span>
              <p className="mt-1 text-xs leading-relaxed text-[#22173e] font-medium">{rule.rule}</p>
            </div>
            <label className="toggle-switch">
              <input
                type="checkbox"
                checked={rule.active}
                onChange={() => setRules((previous) => previous.map((item) => item.id === rule.id ? { ...item, active: !item.active } : item))}
              />
              <span className="slider"></span>
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}
