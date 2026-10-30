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
    <div className="space-y-6 pb-12">
      <header>
        <h1 className="flex items-center gap-3 text-3xl font-extrabold tracking-tight text-white"><span className="material-symbols-outlined text-[32px] text-[#00e3fd]">groups</span>Meetings &amp; Briefing</h1>
        <p className="text-xs text-[#c7c4d8]">Meetings are sourced from your organization calendar. Provider calendar sync and transcripts are not connected.</p>
      </header>

      {message && <div role="status" className={`glass-panel p-4 text-sm ${message.includes("could not") || message.includes("Add a") ? "text-[#ffb4ab]" : "text-[#c7c4d8]"}`}>
        {message}{!loading && message.startsWith("Could not load") && <button onClick={() => void loadMeetings()} className="ml-3 underline">Retry</button>}
      </div>}

      {loading ? <div className="glass-panel p-10 text-center text-sm text-[#c7c4d8]">Loading calendar meetings...</div>
        : meetings.length === 0 ? <div className="glass-panel p-10 text-center">
          <p className="text-sm font-semibold text-white">No calendar events yet.</p>
          <p className="mt-2 text-xs text-[#c7c4d8]">Create an event in Calendar to generate a meeting brief.</p>
        </div>
          : <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="space-y-3 lg:col-span-5">
              <h2 className="text-base font-bold text-white">Scheduled meetings ({meetings.length})</h2>
              {meetings.map((meeting) => <button key={meeting.id} onClick={() => setSelectedMeetingId(meeting.id)} className={`glass-panel block w-full p-4 text-left transition-colors ${selectedMeeting?.id === meeting.id ? "border-[#8781ff] bg-white/10" : "hover:bg-white/5"}`}>
                <span className="text-[10px] font-semibold uppercase text-[#00e3fd]">{new Date(meeting.startsAt).toLocaleString()}</span>
                <h3 className="mt-2 text-sm font-bold text-white">{meeting.title}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-[#c7c4d8]">{meeting.description || "No description"}</p>
              </button>)}
            </section>

            {selectedMeeting && <section className="glass-panel space-y-5 p-6 lg:col-span-7">
              <div className="border-b border-white/10 pb-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#00e3fd]">{new Date(selectedMeeting.startsAt).toLocaleString()} – {new Date(selectedMeeting.endsAt).toLocaleTimeString()}</p>
                <h2 className="mt-2 text-xl font-extrabold text-white">{selectedMeeting.title}</h2>
                <p className="mt-1 text-xs text-[#c7c4d8]">{selectedMeeting.location || "No location provided"}</p>
                {selectedMeeting.description && <p className="mt-4 whitespace-pre-wrap text-sm text-[#c7c4d8]">{selectedMeeting.description}</p>}
              </div>

              <div className="space-y-3 rounded-2xl border border-[#8781ff]/30 bg-gradient-to-tr from-[#8781ff]/10 to-[#00e3fd]/5 p-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white"><span className="material-symbols-outlined text-[#c4c0ff]">psychology</span>AI Meeting Brief</h3>
                  <button disabled={busy} onClick={() => void generateBrief()} className="rounded-lg bg-[#8781ff] px-3 py-2 text-[11px] font-bold text-[#100069] disabled:opacity-50">{busy ? "Working..." : "Generate brief"}</button>
                </div>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#e4e1ee]">{typeof selectedMeeting.metadata?.aiBrief === "string" ? selectedMeeting.metadata.aiBrief : "No brief generated. The AI will use only the details saved on this event."}</p>
              </div>

              <div className="space-y-3 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">Possible decisions / actions</h3>
                  <button disabled={busy} onClick={() => void extractDecisions()} className="rounded-lg bg-white/5 px-3 py-2 text-[11px] font-semibold text-[#c4c0ff] disabled:opacity-50">{busy ? "Working..." : "Analyze description"}</button>
                </div>
                <p className="whitespace-pre-wrap text-xs text-[#c7c4d8]">{typeof selectedMeeting.metadata?.extractedItems === "string" ? selectedMeeting.metadata.extractedItems : "No analysis saved."}</p>
              </div>
            </section>}
          </div>}
    </div>
  );
}
