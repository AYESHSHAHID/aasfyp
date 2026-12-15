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
    <div className="space-y-7 pb-16">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 p-8 rounded-3xl bg-[#22173e] text-white border border-white/10 shadow-lg relative overflow-hidden">
        <div className="architecture-glow absolute inset-0 pointer-events-none" />
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-2">
            <span className="eyebrow text-[#c8baf7]">Unified Communications</span>
            <span className="text-xs text-white/50 font-medium">• Multi-Channel Sync</span>
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-normal text-white tracking-tight">
            Organization Communications
          </h1>
          <p className="text-sm text-white/70 mt-1 max-w-xl font-normal">
            Autonomous email, WhatsApp, and Slack inbox analysis with AI reply drafts.
          </p>
        </div>

        <span className="relative z-10 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white">
          {communications.length} records
        </span>
      </div>

      {message && (
        <p role="status" className={`p-4 rounded-2xl text-xs font-semibold ${message.startsWith("Could not") || message.includes("failed") ? "bg-rose-50 border border-rose-200 text-rose-700" : "bg-purple-50 border border-purple-200 text-[#5b43ae]"}`}>
          {message}
        </p>
      )}

      {loading ? (
        <div className="soft-card bg-white border border-purple-100 p-12 text-center text-sm text-[#777083] rounded-3xl shadow-sm">
          Loading communications...
        </div>
      ) : communications.length === 0 ? (
        <div className="soft-card bg-white border border-purple-100 p-12 text-center rounded-3xl shadow-sm">
          <p className="font-display text-lg font-medium text-[#21173d]">No communications yet.</p>
          <p className="mt-1 text-xs text-[#5f5871]">Messages will appear here when added through the API or connected channels.</p>
          {message && <button onClick={() => void loadCommunications()} className="mt-4 text-xs font-bold text-[#5b43ae] underline">Retry</button>}
        </div>
      ) : (
        <div className="grid min-h-[560px] grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Feed List */}
          <section className="soft-card bg-white border border-purple-100 flex flex-col space-y-4 p-5 rounded-3xl shadow-sm lg:col-span-5">
            <nav className="flex gap-1 border-b border-purple-50 pb-3">
              {[["all", "All"], ["email", "Email"], ["whatsapp", "WhatsApp"], ["slack", "Slack"]].map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => setChannelFilter(value)}
                  className={`flex-1 rounded-full px-2 py-1.5 text-xs font-semibold transition-all ${
                    channelFilter === value
                      ? "bg-[#5b43ae] text-white shadow-sm"
                      : "text-[#5f5871] hover:bg-purple-50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search subject, message, recipient..."
              className="rounded-xl border border-purple-100 bg-[#faf9fc] px-3.5 py-2 text-xs text-[#21173d] outline-none focus:border-[#5b43ae]"
            />
            <div className="max-h-[580px] space-y-2.5 overflow-y-auto pr-1">
              {filtered.map((item) => {
                const isSelected = item.id === selected?.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => { setSelectedId(item.id); setReply(""); setMessage(""); }}
                    className={`block w-full rounded-2xl border p-4 text-left transition-all ${
                      isSelected
                        ? "border-[#5b43ae] bg-[#fbf9fe] shadow-sm"
                        : "border-purple-50 bg-[#faf9fc] hover:bg-purple-50/60"
                    }`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="text-xs font-bold text-[#21173d]">
                        {String(item.metadata?.senderName ?? item.recipient ?? item.channel)}
                      </span>
                      <span className="text-[10px] text-[#777083] font-medium">{new Date(item.createdAt).toLocaleDateString()}</span>
                    </div>
                    <h2 className="mt-1.5 line-clamp-1 font-display text-sm font-medium text-[#21173d]">
                      {item.subject || "(no subject)"}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs text-[#5f5871] leading-relaxed">{item.body}</p>
                    <div className="mt-3 flex justify-between border-t border-purple-100/60 pt-2 text-[10px] uppercase font-bold tracking-wider text-[#765fbd]">
                      <span>{item.channel} · {item.direction}</span>
                      <span>{item.status}</span>
                    </div>
                  </button>
                );
              })}
              {filtered.length === 0 && <p className="py-6 text-center text-xs text-[#777083]">No records match these filters.</p>}
            </div>
          </section>

          {/* Details & AI Reply */}
          {selected && (
            <section className="soft-card bg-white border border-purple-100 flex flex-col space-y-5 p-6 rounded-3xl shadow-sm lg:col-span-7">
              <div className="border-b border-purple-50 pb-4">
                <h2 className="font-display text-xl font-medium text-[#21173d]">{selected.subject || "(no subject)"}</h2>
                <p className="mt-1 text-xs text-[#5f5871]">{selected.direction} · {selected.channel} · {new Date(selected.createdAt).toLocaleString()}</p>
              </div>
              <div className="whitespace-pre-wrap rounded-2xl border border-purple-100 bg-[#faf9fc] p-5 text-xs leading-relaxed text-[#21173d]">
                {selected.body}
              </div>
              <div className="space-y-3 rounded-2xl border border-purple-200 bg-[#f9f7ff] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="eyebrow text-[#5b43ae]">AI Autonomous Reply Draft</h3>
                  <div className="flex gap-1.5">
                    {(["concise", "diplomatic", "decisive"] as const).map((option) => (
                      <button
                        key={option}
                        disabled={busy}
                        onClick={() => void generateReply(option)}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition-all ${
                          tone === option ? "bg-[#5b43ae] text-white shadow-sm" : "bg-white border border-purple-200 text-[#5f5871] hover:bg-purple-50"
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={5}
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  placeholder="Generate or write a response draft..."
                  className="w-full rounded-xl border border-purple-100 bg-white p-3 text-xs leading-relaxed text-[#21173d] outline-none focus:border-[#5b43ae]"
                />
                <div className="flex justify-end pt-1">
                  <button
                    disabled={busy || !reply.trim()}
                    onClick={() => void saveReply()}
                    className="rounded-full bg-[#5b43ae] hover:bg-[#4d379a] px-6 py-2 text-xs font-bold text-white shadow-md shadow-purple-950/20 disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? "Saving..." : "Save Reply Draft"}
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
