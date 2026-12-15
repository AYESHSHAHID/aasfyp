"use client";

import { useEffect, useState } from "react";
import { generateAIText } from "@/lib/ai-client";

type MeetingEvent = {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  location?: string | null;
  attendees?: unknown[];
  metadata?: Record<string, unknown>;
};

export default function MeetingsView() {
  const [meetings, setMeetings] = useState<MeetingEvent[]>([]);
  const [selectedMeetingId, setSelectedMeetingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const selectedMeeting = meetings.find((meeting) => meeting.id === selectedMeetingId) ?? meetings[0];

  const loadMeetings = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/calendar");
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not load meetings.");
      const items = (result.data as MeetingEvent[])
        .filter((event) => Boolean(event.startsAt))
        .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
      setMeetings(items);
      setSelectedMeetingId((current) => items.some((event) => event.id === current) ? current : items[0]?.id ?? "");
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load meetings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMeetings();
  }, []);

  const generateBrief = async () => {
    if (!selectedMeeting) return;
    setBusy(true);
    setMessage("Generating meeting brief...");
    try {
      const brief = await generateAIText(
        `Prepare a concise meeting brief using only the supplied details. Do not invent attendee roles, prior decisions, company metrics, or context. Identify missing context explicitly.\nTitle: ${selectedMeeting.title}\nDescription: ${selectedMeeting.description || "No description provided."}\nTime: ${new Date(selectedMeeting.startsAt).toLocaleString()}\nLocation: ${selectedMeeting.location || "Not specified"}\nAttendees: ${JSON.stringify(selectedMeeting.attendees ?? [])}`,
      );
      const metadata = { ...(selectedMeeting.metadata ?? {}), aiBrief: brief };
      const response = await fetch(`/api/calendar/${selectedMeeting.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ metadata }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not save meeting brief.");
      setMeetings((current) => current.map((item) => item.id === selectedMeeting.id ? { ...item, metadata } : item));
      setMessage("Brief generated and saved. Review its source details before relying on it.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not generate meeting brief.");
    } finally {
      setBusy(false);
    }
  };

  const extractDecisions = async () => {
    if (!selectedMeeting) return;
    if (!selectedMeeting.description.trim()) {
      setMessage("Add a meeting description before asking AI to identify possible action items.");
      return;
    }
    setBusy(true);
    setMessage("Analyzing meeting description...");
    try {
      const output = await generateAIText(
        `From this meeting description, list only explicitly stated decisions or action items. If none are present, say "No explicit decisions or action items found." Do not fabricate transcript content.\n\n${selectedMeeting.description}`,
      );
      const metadata = { ...(selectedMeeting.metadata ?? {}), extractedItems: output };
      const response = await fetch(`/api/calendar/${selectedMeeting.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ metadata }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not save analysis.");
      setMeetings((current) => current.map((item) => item.id === selectedMeeting.id ? { ...item, metadata } : item));
      setMessage("Possible items extracted from the saved description; no transcript was analyzed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not analyze description.");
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
            <span className="eyebrow text-[#c8baf7]">Executive Intelligence</span>
            <span className="text-xs text-white/50 font-medium">• Automated Synthesis</span>
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-normal text-white tracking-tight">
            Meetings &amp; Briefings
          </h1>
          <p className="text-sm text-white/70 mt-1 max-w-xl font-normal">
            Autonomous pre-meeting briefings, strategic agenda synthesis, and action-item tracking.
          </p>
        </div>

        <span className="relative z-10 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white">
          {meetings.length} Scheduled
        </span>
      </div>

      {message && (
        <div role="status" className={`p-4 rounded-2xl text-xs font-semibold ${message.includes("could not") || message.includes("Add a") ? "bg-rose-50 border border-rose-200 text-rose-700" : "bg-purple-50 border border-purple-200 text-[#5b43ae]"}`}>
          {message}{!loading && message.startsWith("Could not load") && <button onClick={() => void loadMeetings()} className="ml-3 underline font-bold">Retry</button>}
        </div>
      )}

      {loading ? (
        <div className="soft-card bg-white border border-purple-100 p-12 text-center text-sm text-[#777083] rounded-3xl shadow-sm">
          Loading calendar meetings...
        </div>
      ) : meetings.length === 0 ? (
        <div className="soft-card bg-white border border-purple-100 p-12 text-center rounded-3xl shadow-sm">
          <p className="font-display text-lg font-medium text-[#21173d]">No calendar events yet.</p>
          <p className="mt-1 text-xs text-[#5f5871]">Create an event in Calendar to generate a meeting brief.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Meetings List */}
          <section className="soft-card bg-white border border-purple-100 space-y-3 p-5 rounded-3xl shadow-sm lg:col-span-5">
            <h2 className="font-display text-lg font-medium text-[#21173d] mb-1">Scheduled Meetings ({meetings.length})</h2>
            <div className="space-y-2.5 max-h-[580px] overflow-y-auto pr-1">
              {meetings.map((meeting) => {
                const isSelected = selectedMeeting?.id === meeting.id;
                return (
                  <button
                    key={meeting.id}
                    onClick={() => setSelectedMeetingId(meeting.id)}
                    className={`block w-full p-4 rounded-2xl border text-left transition-all ${
                      isSelected
                        ? "border-[#5b43ae] bg-[#fbf9fe] shadow-sm"
                        : "border-purple-50 bg-[#faf9fc] hover:bg-purple-50/60"
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#765fbd]">
                      {new Date(meeting.startsAt).toLocaleString()}
                    </span>
                    <h3 className="mt-1 font-display text-base font-medium text-[#21173d]">{meeting.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-[#5f5871]">{meeting.description || "No description provided."}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Meeting Details & Briefing */}
          {selectedMeeting && (
            <section className="soft-card bg-white border border-purple-100 space-y-5 p-6 rounded-3xl shadow-sm lg:col-span-7">
              <div className="border-b border-purple-50 pb-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#765fbd]">
                  {new Date(selectedMeeting.startsAt).toLocaleString()} – {new Date(selectedMeeting.endsAt).toLocaleTimeString()}
                </p>
                <h2 className="mt-1 font-display text-2xl font-medium text-[#21173d]">{selectedMeeting.title}</h2>
                <p className="mt-1 text-xs text-[#777083] flex items-center gap-1 font-medium">
                  <span className="material-symbols-outlined text-[14px] text-[#5b43ae]">pin_drop</span>
                  {selectedMeeting.location || "No location specified"}
                </p>
                {selectedMeeting.description && (
                  <p className="mt-4 whitespace-pre-wrap rounded-2xl border border-purple-100 bg-[#faf9fc] p-4 text-xs leading-relaxed text-[#21173d]">
                    {selectedMeeting.description}
                  </p>
                )}
              </div>

              {/* AI Meeting Brief */}
              <div className="space-y-3 rounded-2xl border border-purple-200 bg-[#f9f7ff] p-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="eyebrow text-[#5b43ae] flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-[#5b43ae]">psychology</span>
                    AI Executive Brief
                  </h3>
                  <button
                    disabled={busy}
                    onClick={() => void generateBrief()}
                    className="rounded-full bg-[#5b43ae] hover:bg-[#4d379a] px-4 py-1.5 text-xs font-bold text-white shadow-md shadow-purple-950/20 disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? "Working..." : "Generate Brief"}
                  </button>
                </div>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#21173d]">
                  {typeof selectedMeeting.metadata?.aiBrief === "string"
                    ? selectedMeeting.metadata.aiBrief
                    : "No brief generated yet. Click 'Generate Brief' to synthesize meeting objectives."}
                </p>
              </div>

              {/* Possible Decisions / Actions */}
              <div className="space-y-3 rounded-2xl border border-purple-100 bg-[#fbfaff] p-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="eyebrow text-[#5f5871]">Extracted Decisions &amp; Actions</h3>
                  <button
                    disabled={busy}
                    onClick={() => void extractDecisions()}
                    className="rounded-full border border-purple-200 bg-white hover:bg-purple-50 px-3.5 py-1 text-xs font-semibold text-[#5b43ae] disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? "Analyzing..." : "Analyze Description"}
                  </button>
                </div>
                <p className="whitespace-pre-wrap text-xs text-[#5f5871] leading-relaxed">
                  {typeof selectedMeeting.metadata?.extractedItems === "string"
                    ? selectedMeeting.metadata.extractedItems
                    : "No action items extracted."}
                </p>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
