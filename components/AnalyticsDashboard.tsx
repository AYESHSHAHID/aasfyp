"use client";

import { useEffect, useState } from "react";

type AnalyticsData = {
  organizationId: string;
  tasks: { total: string; completed: string };
  communications: { total: string };
  social: { total: string; published: string };
  voice: { total: string; queued: string };
  timeline: Array<{ day: string; tasks: string; communications: string; social: string; calendar: string }>;
};

const metrics = [
  { key: "tasks", label: "Tasks", color: "bg-[#c4c0ff]" },
  { key: "communications", label: "Communications", color: "bg-[#00e3fd]" },
  { key: "social", label: "Social posts", color: "bg-[#ffb785]" },
  { key: "calendar", label: "Calendar events", color: "bg-[#8781ff]" },
] as const;

export default function AnalyticsDashboard() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [message, setMessage] = useState("Loading organization analytics...");

  const loadAnalytics = async () => {
    setMessage("Loading organization analytics...");
    try {
      const response = await fetch("/api/analytics");
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not load analytics.");
      setData(result.data);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load analytics.");
    }
  };

  useEffect(() => {
    void loadAnalytics();
  }, []);

  const exportReport = () => {
    if (!data) return;
    const rows = [
      ["Metric", "Value"],
      ["Tasks", data.tasks.total],
      ["Completed tasks", data.tasks.completed],
      ["Communications", data.communications.total],
      ["Social posts", data.social.total],
      ["Published posts", data.social.published],
      ["Voice runs", data.voice.total],
      [],
      ["Day", "Tasks created", "Communications", "Social posts", "Calendar events"],
      ...data.timeline.map((row) => [row.day, row.tasks, row.communications, row.social, row.calendar]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "aas-organization-analytics.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!data) {
    return <div role={message.startsWith("Loading") ? "status" : "alert"} className="glass-panel p-8 text-center text-sm text-[#c7c4d8]">
      {message}
      {!message.startsWith("Loading") && <button onClick={() => void loadAnalytics()} className="ml-3 underline">Retry</button>}
    </div>;
  }

  const totals: Record<(typeof metrics)[number]["key"], number> = {
    tasks: Number(data.tasks.total),
    communications: Number(data.communications.total),
    social: Number(data.social.total),
    calendar: data.timeline.reduce((sum, row) => sum + Number(row.calendar), 0),
  };
  const peak = Math.max(1, ...data.timeline.flatMap((row) => metrics.map((metric) => Number(row[metric.key]))));

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-extrabold tracking-tight text-white"><span className="material-symbols-outlined text-[32px] text-[#8781ff]">analytics</span>Organization Analytics</h1>
          <p className="text-xs text-[#c7c4d8]">Actual PostgreSQL records for {data.organizationId}; daily activity covers the last seven days.</p>
        </div>
        <button onClick={exportReport} className="flex items-center gap-2 rounded-xl bg-[#8781ff] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#100069] hover:bg-[#c4c0ff]">
          <span className="material-symbols-outlined text-[18px]">download</span>Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Tasks" value={data.tasks.total} detail={`${data.tasks.completed} completed`} icon="task_alt" />
        <MetricCard title="Communications" value={data.communications.total} detail="Saved organization records" icon="inbox" />
        <MetricCard title="Social posts" value={data.social.total} detail={`${data.social.published} published`} icon="share" />
        <MetricCard title="Voice runs" value={data.voice.total} detail={`${data.voice.queued} queued or running`} icon="graphic_eq" />
      </div>

      <section className="glass-panel space-y-5 p-6">
        <div>
          <h2 className="text-base font-bold text-white">Daily record activity</h2>
          <p className="text-xs text-[#c7c4d8]">Counts of records created per day. No model accuracy or social reach is inferred.</p>
        </div>
        <div className="space-y-4">
          {data.timeline.map((row) => <div key={row.day} className="grid grid-cols-[44px_1fr] items-center gap-3">
            <span className="text-xs font-semibold text-[#c7c4d8]">{row.day}</span>
            <div className="space-y-1.5">
              {metrics.map((metric) => {
                const count = Number(row[metric.key]);
                return <div key={metric.key} className="flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#1b1b24]"><div className={`h-full rounded-full ${metric.color}`} style={{ width: `${count ? Math.max(2, count / peak * 100) : 0}%` }} /></div>
                  <span className="w-5 text-right text-[10px] text-[#c7c4d8]">{count}</span>
                </div>;
              })}
            </div>
          </div>)}
        </div>
        <div className="flex flex-wrap gap-4 border-t border-white/10 pt-4">
          {metrics.map((metric) => <span key={metric.key} className="flex items-center gap-2 text-[11px] text-[#c7c4d8]"><span className={`h-2.5 w-2.5 rounded-full ${metric.color}`} />{metric.label}</span>)}
        </div>
      </section>
    </div>
  );
}

function MetricCard({ title, value, detail, icon }: { title: string; value: string; detail: string; icon: string }) {
  return <section className="glass-panel flex flex-col justify-between p-5">
    <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold text-[#c7c4d8]">{title}</span><span className="material-symbols-outlined text-[#c4c0ff]">{icon}</span></div>
    <div><span className="block text-3xl font-extrabold text-white">{value}</span><p className="mt-2 text-[10px] text-[#c7c4d8]">{detail}</p></div>
  </section>;
}
