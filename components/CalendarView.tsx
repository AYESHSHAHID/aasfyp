"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type CalendarEvent = {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  location?: string | null;
  attendees?: string[] | unknown[];
};

function localDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function CalendarView() {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => localDate(new Date()));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [location, setLocation] = useState("");

  const loadEvents = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/calendar");
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not load calendar events.");
      setEvents(result.data);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load calendar events.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadEvents();
  }, []);

  const days = useMemo(() => {
    const firstWeekday = month.getDay();
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  }, [month]);

  const selectedEvents = events
    .filter((event) => localDate(new Date(event.startsAt)) === selectedDate)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

  const changeMonth = (amount: number) => {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  };

  const createEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim() || !startsAt || !endsAt) return;
    if (Date.parse(endsAt) <= Date.parse(startsAt)) {
      setMessage("The end time must be after the start time.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ title: title.trim(), startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString(), location: location.trim() || null }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not save calendar event.");
      setSelectedDate(localDate(new Date(startsAt)));
      setMonth(new Date(new Date(startsAt).getFullYear(), new Date(startsAt).getMonth(), 1));
      setTitle("");
      setStartsAt("");
      setEndsAt("");
      setLocation("");
      setIsCreating(false);
      await loadEvents();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save calendar event.");
    } finally {
      setSaving(false);
    }
  };

  const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(month);
  const selectedLabel = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(new Date(`${selectedDate}T12:00:00`));

  return (
    <div className="space-y-7 pb-16">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 p-8 rounded-3xl bg-[#22173e] text-white border border-white/10 shadow-lg relative overflow-hidden">
        <div className="architecture-glow absolute inset-0 pointer-events-none" />
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-2">
            <span className="eyebrow text-[#c8baf7]">Executive Scheduling</span>
            <span className="text-xs text-white/50 font-medium">• Postgres Verified</span>
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-normal text-white tracking-tight">
            Calendar &amp; Executive Meetings
          </h1>
          <p className="text-sm text-white/70 mt-1 max-w-xl font-normal">
            Autonomous multi-agent meeting scheduler and calendar management.
          </p>
        </div>

        <button
          onClick={() => setIsCreating((open) => !open)}
          className="relative z-10 flex items-center gap-2 rounded-full bg-[#5b43ae] hover:bg-[#4d379a] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-purple-950/40 transition-all cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          Schedule Meeting
        </button>
      </div>

      {message && (
        <div role="alert" className="p-4 rounded-2xl bg-purple-50 border border-purple-200 text-xs font-semibold text-[#5b43ae] flex items-center justify-between">
          <span>{message}</span>
          <button onClick={() => void loadEvents()} className="underline font-bold">Retry</button>
        </div>
      )}

      {isCreating && (
        <form onSubmit={createEvent} className="soft-card bg-white border border-purple-100 p-6 rounded-3xl shadow-sm grid gap-4 md:grid-cols-2">
          <label className="space-y-1.5 text-xs font-semibold text-[#5f5871] md:col-span-2">Title
            <input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Executive Board Review" className="w-full rounded-xl border border-purple-100 bg-[#faf9fc] px-4 py-2.5 text-xs text-[#21173d] outline-none focus:border-[#5b43ae]" />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-[#5f5871]">Starts
            <input type="datetime-local" required value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="w-full rounded-xl border border-purple-100 bg-[#faf9fc] px-4 py-2.5 text-xs text-[#21173d] outline-none focus:border-[#5b43ae]" />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-[#5f5871]">Ends
            <input type="datetime-local" required value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className="w-full rounded-xl border border-purple-100 bg-[#faf9fc] px-4 py-2.5 text-xs text-[#21173d] outline-none focus:border-[#5b43ae]" />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-[#5f5871] md:col-span-2">Location (optional)
            <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="e.g. Conference Room A or Google Meet" className="w-full rounded-xl border border-purple-100 bg-[#faf9fc] px-4 py-2.5 text-xs text-[#21173d] outline-none focus:border-[#5b43ae]" />
          </label>
          <div className="flex justify-end gap-2 md:col-span-2 pt-2">
            <button type="button" onClick={() => setIsCreating(false)} className="rounded-full border border-purple-200 px-5 py-2 text-xs font-semibold text-[#5f5871] hover:bg-purple-50">Cancel</button>
            <button disabled={saving} className="rounded-full bg-[#5b43ae] hover:bg-[#4d379a] px-6 py-2 text-xs font-bold text-white shadow-md shadow-purple-950/20 disabled:opacity-50">{saving ? "Saving..." : "Save Event"}</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Calendar Picker */}
        <div className="soft-card bg-white border border-purple-100 space-y-4 p-6 rounded-3xl shadow-sm">
          <div className="flex items-center justify-between pb-2">
            <button aria-label="Previous month" onClick={() => changeMonth(-1)} className="rounded-full p-1.5 text-[#5f5871] hover:bg-purple-50 hover:text-[#21173d] transition-colors"><span className="material-symbols-outlined">chevron_left</span></button>
            <h2 className="font-display text-lg font-medium text-[#21173d]">{monthLabel}</h2>
            <button aria-label="Next month" onClick={() => changeMonth(1)} className="rounded-full p-1.5 text-[#5f5871] hover:bg-purple-50 hover:text-[#21173d] transition-colors"><span className="material-symbols-outlined">chevron_right</span></button>
          </div>
          <div className="grid grid-cols-7 gap-1 border-b border-purple-50 py-2 text-center text-xs font-bold text-[#765fbd]">
            {["SU", "MO", "TU", "WE", "TH", "FR", "SA"].map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {days.map((day, index) => {
              if (!day) return <span key={`blank-${index}`} />;
              const dateKey = localDate(new Date(month.getFullYear(), month.getMonth(), day));
              const hasEvent = events.some((item) => localDate(new Date(item.startsAt)) === dateKey);
              const isSelected = selectedDate === dateKey;
              return (
                <button
                  key={dateKey}
                  onClick={() => setSelectedDate(dateKey)}
                  className={`relative flex h-9 items-center justify-center rounded-xl font-medium transition-all ${
                    isSelected
                      ? "bg-[#5b43ae] font-bold text-white shadow-md shadow-purple-950/20"
                      : "text-[#21173d] hover:bg-purple-50"
                  }`}
                >
                  {day}
                  {hasEvent && (
                    <span className={`absolute bottom-1 h-1 w-1 rounded-full ${isSelected ? "bg-white" : "bg-[#5b43ae]"}`} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Agenda Events */}
        <div className="soft-card bg-white border border-purple-100 space-y-4 p-6 rounded-3xl shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between border-b border-purple-50 pb-3">
            <h2 className="font-display text-lg font-medium text-[#21173d]">Agenda for {selectedLabel}</h2>
            <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#f1ecff] text-[#5b43ae]">{selectedEvents.length} Events</span>
          </div>
          {loading ? (
            <p className="py-8 text-center text-sm text-[#777083]">Loading events...</p>
          ) : selectedEvents.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#777083]">No events scheduled for this day.</p>
          ) : (
            selectedEvents.map((item) => (
              <article key={item.id} className="rounded-2xl border border-purple-100 border-l-4 border-l-[#5b43ae] bg-[#fbfaff] p-5">
                <p className="font-mono text-xs font-bold text-[#5b43ae]">
                  {new Date(item.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – {new Date(item.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
                <h3 className="mt-1.5 font-display text-base font-medium text-[#21173d]">{item.title}</h3>
                {item.description && <p className="mt-1 text-xs text-[#5f5871]">{item.description}</p>}
                {item.location && <p className="mt-2 text-xs text-[#777083] flex items-center gap-1 font-medium"><span className="material-symbols-outlined text-[14px] text-[#5b43ae]">pin_drop</span>{item.location}</p>}
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
