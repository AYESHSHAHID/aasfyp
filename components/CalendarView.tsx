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
    <div className="space-y-6 pb-12">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-extrabold tracking-tight text-white">
            <span className="material-symbols-outlined text-[32px] text-[#00e3fd]">calendar_today</span>
            Calendar &amp; Executive Meetings
          </h1>
          <p className="text-xs text-[#c7c4d8]">Organization calendar events stored in PostgreSQL. External calendar sync is not connected.</p>
        </div>
        <button onClick={() => setIsCreating((open) => !open)} className="flex items-center gap-2 rounded-xl bg-[#8781ff] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#100069] hover:bg-[#c4c0ff]">
          <span className="material-symbols-outlined text-[18px]">add</span>
          Schedule Meeting
        </button>
      </div>

      {message && <div role="alert" className="glass-panel p-4 text-sm text-[#ffb4ab]">{message}<button onClick={() => void loadEvents()} className="ml-3 underline">Retry</button></div>}

      {isCreating && (
        <form onSubmit={createEvent} className="glass-panel grid gap-3 p-5 md:grid-cols-2">
          <label className="space-y-1 text-xs text-[#c7c4d8] md:col-span-2">Title
            <input required value={title} onChange={(event) => setTitle(event.target.value)} className="w-full rounded-lg border border-white/10 bg-[#1b1b24] px-3 py-2 text-white" />
          </label>
          <label className="space-y-1 text-xs text-[#c7c4d8]">Starts
            <input type="datetime-local" required value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="w-full rounded-lg border border-white/10 bg-[#1b1b24] px-3 py-2 text-white" />
          </label>
          <label className="space-y-1 text-xs text-[#c7c4d8]">Ends
            <input type="datetime-local" required value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className="w-full rounded-lg border border-white/10 bg-[#1b1b24] px-3 py-2 text-white" />
          </label>
          <label className="space-y-1 text-xs text-[#c7c4d8] md:col-span-2">Location (optional)
            <input value={location} onChange={(event) => setLocation(event.target.value)} className="w-full rounded-lg border border-white/10 bg-[#1b1b24] px-3 py-2 text-white" />
          </label>
          <div className="flex justify-end gap-2 md:col-span-2">
            <button type="button" onClick={() => setIsCreating(false)} className="rounded-lg bg-white/5 px-4 py-2 text-xs text-white">Cancel</button>
            <button disabled={saving} className="rounded-lg bg-[#8781ff] px-4 py-2 text-xs font-bold text-[#100069] disabled:opacity-50">{saving ? "Saving..." : "Save Event"}</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="glass-panel space-y-4 p-6">
          <div className="flex items-center justify-between">
            <button aria-label="Previous month" onClick={() => changeMonth(-1)} className="rounded-lg p-1 text-[#c7c4d8] hover:text-white"><span className="material-symbols-outlined">chevron_left</span></button>
            <h2 className="font-bold text-white">{monthLabel}</h2>
            <button aria-label="Next month" onClick={() => changeMonth(1)} className="rounded-lg p-1 text-[#c7c4d8] hover:text-white"><span className="material-symbols-outlined">chevron_right</span></button>
          </div>
          <div className="grid grid-cols-7 gap-1 border-b border-white/10 py-2 text-center text-xs font-semibold text-[#c7c4d8]">
            {["SU", "MO", "TU", "WE", "TH", "FR", "SA"].map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {days.map((day, index) => {
              if (!day) return <span key={`blank-${index}`} />;
              const dateKey = localDate(new Date(month.getFullYear(), month.getMonth(), day));
              const hasEvent = events.some((item) => localDate(new Date(item.startsAt)) === dateKey);
              return <button key={dateKey} onClick={() => setSelectedDate(dateKey)} className={`relative flex h-9 items-center justify-center rounded-xl font-medium ${selectedDate === dateKey ? "bg-[#8781ff] font-bold text-[#100069]" : "text-white hover:bg-white/10"}`}>
                {day}{hasEvent && <span className={`absolute bottom-1 h-1 w-1 rounded-full ${selectedDate === dateKey ? "bg-[#100069]" : "bg-[#00e3fd]"}`} />}
              </button>;
            })}
          </div>
        </div>

        <div className="glass-panel space-y-4 p-6 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-bold text-white">Agenda for {selectedLabel}</h2>
            <span className="text-xs font-semibold uppercase text-[#00e3fd]">{selectedEvents.length} Events</span>
          </div>
          {loading ? <p className="py-8 text-center text-sm text-[#c7c4d8]">Loading events...</p>
            : selectedEvents.length === 0 ? <p className="py-8 text-center text-sm text-[#c7c4d8]">No events scheduled for this day.</p>
              : selectedEvents.map((item) => (
                <article key={item.id} className="rounded-xl border border-white/10 border-l-4 border-l-[#8781ff] bg-[#1b1b24]/50 p-4">
                  <p className="font-mono text-xs font-bold text-[#c4c0ff]">{new Date(item.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – {new Date(item.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
                  <h3 className="mt-2 text-sm font-bold text-white">{item.title}</h3>
                  {item.description && <p className="mt-1 text-xs text-[#c7c4d8]">{item.description}</p>}
                  {item.location && <p className="mt-2 text-xs text-[#c7c4d8]">{item.location}</p>}
                </article>
              ))}
        </div>
      </div>
    </div>
  );
}
