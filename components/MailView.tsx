"use client";

import { useEffect, useMemo, useState } from "react";
import { generateAIText } from "@/lib/ai-client";

type Communication = {
  id: string;
  channel: string;
  direction: string;
  status: string;
  subject?: string | null;
  body: string;
  recipient?: string | null;
  createdAt: string;
  metadata?: Record<string, unknown>;
};

export default function MailView() {
  const [communications, setCommunications] = useState<Communication[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [channelFilter, setChannelFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [tone, setTone] = useState<"concise" | "diplomatic" | "decisive">("concise");
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const loadCommunications = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/communications");
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not load communications.");
      const data = result.data as Communication[];
      setCommunications(data);
      setSelectedId((current) => data.some((item) => item.id === current) ? current : data[0]?.id ?? "");
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load communications.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCommunications();
  }, []);

  const selected = communications.find((item) => item.id === selectedId);
  const filtered = useMemo(() => communications.filter((item) => {
    const channelMatch = channelFilter === "all" || item.channel === channelFilter;
    const searchText = `${item.subject ?? ""} ${item.body} ${item.recipient ?? ""} ${item.channel}`.toLowerCase();
    return channelMatch && searchText.includes(search.toLowerCase().trim());
  }), [communications, channelFilter, search]);

  const generateReply = async (selectedTone: typeof tone) => {
    if (!selected) return;
    setTone(selectedTone);
    setBusy(true);
    setMessage("Generating reply draft...");
    try {
      const text = await generateAIText(
        `Draft a ${selectedTone} reply to this message. Do not claim approval, commitment, or action unless explicitly authorized by the message. Return only the reply text.\nChannel: ${selected.channel}\nSubject: ${selected.subject ?? "(no subject)"}\nMessage:\n${selected.body}`,
      );
      setReply(text);
      setMessage("AI draft ready. Review it before saving.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Reply generation failed.");
    } finally {
      setBusy(false);
    }
  };

  const saveReply = async () => {
    if (!selected || !reply.trim()) return;
    setBusy(true);
    setMessage("Saving reply as a draft...");
    try {
      const response = await fetch("/api/communications", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          channel: selected.channel,
          direction: "outbound",
          status: "draft",
          subject: selected.subject ? `Re: ${selected.subject}` : null,
          body: reply.trim(),
          recipient: selected.recipient,
          metadata: { sourceCommunicationId: selected.id, tone },
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not save reply draft.");
      setMessage("Reply draft saved. No message was sent.");
      setReply("");
      await loadCommunications();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save reply draft.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-extrabold tracking-tight text-white"><span className="material-symbols-outlined text-[32px] text-[#00e3fd]">inbox</span>Organization Communications</h1>
          <p className="text-xs text-[#c7c4d8]">Saved organization communications. Provider inbox synchronization and sending are not connected.</p>
        </div>
        <span className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-[#c7c4d8]">{communications.length} records</span>
      </header>

      {message && <p role="status" className={`glass-panel p-3 text-xs ${message.startsWith("Could not") || message.includes("failed") ? "text-[#ffb4ab]" : "text-[#c7c4d8]"}`}>{message}</p>}
      {loading ? <div className="glass-panel p-10 text-center text-sm text-[#c7c4d8]">Loading communications...</div>
        : communications.length === 0 ? <div className="glass-panel p-10 text-center">
          <p className="text-sm font-semibold text-white">No communications yet.</p>
          <p className="mt-2 text-xs text-[#c7c4d8]">Messages will appear here when added through the API or a connected provider.</p>
          {message && <button onClick={() => void loadCommunications()} className="mt-4 text-xs text-[#c4c0ff] underline">Retry</button>}
        </div>
          : <div className="grid min-h-[560px] grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="glass-panel flex flex-col space-y-4 p-4 lg:col-span-5">
              <nav className="flex gap-1 border-b border-white/10 pb-3">
                {[["all", "All"], ["email", "Email"], ["whatsapp", "WhatsApp"], ["slack", "Slack"]].map(([value, label]) =>
                  <button key={value} onClick={() => setChannelFilter(value)} className={`flex-1 rounded-lg px-2 py-2 text-xs font-semibold ${channelFilter === value ? "bg-[#8781ff] text-[#100069]" : "text-[#c7c4d8] hover:bg-white/5"}`}>{label}</button>)}
              </nav>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search subject, message, or recipient..." className="rounded-xl border border-white/10 bg-[#1b1b24] px-3 py-2 text-xs text-white outline-none focus:border-[#8781ff]" />
              <div className="max-h-[580px] space-y-2 overflow-y-auto">
                {filtered.map((item) => <button key={item.id} onClick={() => { setSelectedId(item.id); setReply(""); setMessage(""); }} className={`block w-full rounded-xl border p-3 text-left ${item.id === selected?.id ? "border-[#8781ff] bg-white/10" : "border-white/5 bg-[#1b1b24]/40 hover:bg-white/5"}`}>
                  <div className="flex justify-between gap-2"><span className="text-xs font-bold text-white">{String(item.metadata?.senderName ?? item.recipient ?? item.channel)}</span><span className="text-[10px] text-[#c7c4d8]">{new Date(item.createdAt).toLocaleString()}</span></div>
                  <h2 className="mt-2 line-clamp-1 text-xs font-semibold text-[#c4c0ff]">{item.subject || "(no subject)"}</h2>
                  <p className="mt-1 line-clamp-2 text-[11px] text-[#c7c4d8]">{item.body}</p>
                  <div className="mt-2 flex justify-between border-t border-white/5 pt-2 text-[10px] uppercase text-[#c7c4d8]"><span>{item.channel} · {item.direction}</span><span>{item.status}</span></div>
                </button>)}
                {filtered.length === 0 && <p className="py-6 text-center text-xs text-[#c7c4d8]">No records match these filters.</p>}
              </div>
            </section>

            {selected && <section className="glass-panel flex flex-col space-y-5 p-6 lg:col-span-7">
              <div className="border-b border-white/10 pb-4">
                <h2 className="text-lg font-bold text-white">{selected.subject || "(no subject)"}</h2>
                <p className="mt-2 text-xs text-[#c7c4d8]">{selected.direction} · {selected.channel} · {new Date(selected.createdAt).toLocaleString()}</p>
              </div>
              <div className="whitespace-pre-wrap rounded-xl border border-white/5 bg-[#1b1b24]/40 p-4 text-xs leading-relaxed text-[#e4e1ee]">{selected.body}</div>
              <div className="space-y-3 rounded-xl border border-[#8781ff]/30 bg-gradient-to-r from-[#8781ff]/10 to-[#00e3fd]/10 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">AI Reply Draft</h3>
                  <div className="flex gap-1">{(["concise", "diplomatic", "decisive"] as const).map((option) => <button key={option} disabled={busy} onClick={() => void generateReply(option)} className={`rounded-md px-2.5 py-1 text-[11px] capitalize ${tone === option ? "bg-[#8781ff] text-[#100069]" : "bg-white/5 text-[#c7c4d8]"}`}>{option}</button>)}</div>
                </div>
                <textarea rows={6} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Generate or write a reply draft..." className="w-full rounded-xl border border-white/10 bg-[#1b1b24] p-3 text-xs leading-relaxed text-white outline-none focus:border-[#8781ff]" />
                <div className="flex justify-end"><button disabled={busy || !reply.trim()} onClick={() => void saveReply()} className="rounded-xl bg-[#8781ff] px-5 py-2 text-xs font-bold uppercase text-[#100069] disabled:opacity-50">{busy ? "Saving..." : "Save Reply Draft"}</button></div>
              </div>
            </section>}
          </div>}
    </div>
  );
}
