"use client";

import { useEffect, useState } from "react";

type DashboardData = {
  organizationId: string;
  schedule: Array<{ time: string; title: string; location?: string; active?: boolean }>;
  insights: Array<{ message: string; action: string }>;
  taskLoad: { remaining: number; completionPercent: number };
  priorityCommunications: Array<{ initials: string; sender: string; age: string; preview: string }>;
  nextUp: { month: string; day: string; title: string; time: string } | null;
  contentPipeline: Array<{ title: string; status: "Drafting" | "Scheduled" }>;
};

export default function DashboardOverview() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [message, setMessage] = useState("Loading organization dashboard...");

  const loadDashboard = async () => {
    setMessage("Loading organization dashboard...");
    try {
      const response = await fetch("/api/dashboard");
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not load dashboard.");
      setDashboard(result.data);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load dashboard.");
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  if (!dashboard) {
    return <div className="glass-panel p-8 text-center text-sm text-[#c7c4d8]" role={message.startsWith("Loading") ? "status" : "alert"}>
      {message}
      {!message.startsWith("Loading") && <button onClick={() => void loadDashboard()} className="ml-3 underline">Retry</button>}
    </div>;
  }

  const completion = Math.min(100, Math.max(0, dashboard.taskLoad.completionPercent));
  return (
    <div className="space-y-6 pb-12">
      <div className="mb-6">
        <h1 className="mb-1 text-3xl font-extrabold tracking-tight text-white">Organization Overview</h1>
        <p className="text-sm text-[#c7c4d8]">Live records for {dashboard.organizationId}.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3 lg:grid-cols-4">
        <section className="glass-panel flex min-h-[280px] flex-col p-6 md:col-span-2">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-white"><span className="material-symbols-outlined text-[#c4c0ff]">today</span>Upcoming Schedule</h2>
          {dashboard.schedule.length ? <div className="space-y-4">
            {dashboard.schedule.map((item, index) => <div key={`${item.time}-${item.title}`} className="flex gap-4">
              <div className={`mt-1 h-3 w-3 rounded-full ${index === 0 ? "bg-[#8781ff]" : "border-2 border-[#00e3fd]"}`} />
              <div><p className="text-[11px] font-semibold uppercase tracking-wider text-[#c4c0ff]">{item.time}</p><p className="text-sm font-semibold text-white">{item.title}</p>{item.location && <p className="text-xs text-[#c7c4d8]">{item.location}</p>}</div>
            </div>)}
          </div> : <p className="my-auto text-sm text-[#c7c4d8]">No upcoming calendar events.</p>}
        </section>

        <section className="glass-panel p-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-white"><span className="material-symbols-outlined text-[#ffb785]">check_circle</span>Task Load</h2>
          <p className="text-4xl font-extrabold text-white">{dashboard.taskLoad.remaining}</p>
          <p className="text-xs text-[#c7c4d8]">Active tasks</p>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#2a2933]"><div className="h-full bg-[#ffb785]" style={{ width: `${completion}%` }} /></div>
          <p className="mt-2 text-xs text-[#c7c4d8]">{completion}% of tasks completed</p>
        </section>

        <section className="glass-panel p-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-white"><span className="material-symbols-outlined text-[#c4c0ff]">psychology</span>Organization Signals</h2>
          {dashboard.insights.length ? dashboard.insights.map((item) => <p key={item.message} className="rounded-xl border border-white/10 bg-[#1b1b24]/50 p-3 text-xs text-[#e4e1ee]">{item.message}</p>) : <p className="text-sm text-[#c7c4d8]">No activity insights yet.</p>}
        </section>

        <section className="glass-panel p-6 md:col-span-2">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-white"><span className="material-symbols-outlined text-[#00e3fd]">inbox</span>Recent Communications</h2>
          {dashboard.priorityCommunications.length ? <div className="space-y-3">
            {dashboard.priorityCommunications.map((item, index) => <article key={`${item.sender}-${index}`} className="flex items-start gap-3 rounded-xl border border-white/5 p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2a2933] text-xs font-bold text-[#c7c4d8]">{item.initials}</div>
              <div className="min-w-0 flex-1"><div className="flex justify-between gap-3"><h3 className="truncate text-xs font-semibold text-white">{item.sender}</h3><span className="text-[10px] text-[#c7c4d8]">{item.age}</span></div><p className="truncate text-xs text-[#c7c4d8]">{item.preview}</p></div>
            </article>)}
          </div> : <p className="text-sm text-[#c7c4d8]">No communications recorded.</p>}
        </section>

        <section className="glass-panel p-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-white"><span className="material-symbols-outlined text-[#ffb785]">share</span>Social Drafts</h2>
          {dashboard.contentPipeline.length ? <ul className="space-y-3">{dashboard.contentPipeline.map((item, index) => <li key={`${item.title}-${index}`} className="border-b border-white/5 pb-2"><p className="line-clamp-2 text-xs text-white">{item.title}</p><span className="text-[10px] text-[#c7c4d8]">{item.status}</span></li>)}</ul> : <p className="text-sm text-[#c7c4d8]">No social drafts or scheduled posts.</p>}
        </section>
      </div>
    </div>
  );
}
