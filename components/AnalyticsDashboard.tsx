"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  CheckSquare,
  Mail,
  Share2,
  Mic,
  Download,
  Calendar,
  Layers,
  Activity,
  ArrowUpRight
} from "lucide-react";

type AnalyticsData = {
  organizationId: string;
  tasks: { total: string; completed: string };
  communications: { total: string };
  social: { total: string; published: string };
  voice: { total: string; queued: string };
  timeline: Array<{ day: string; tasks: string; communications: string; social: string; calendar: string }>;
};

const metrics = [
  { key: "tasks", label: "Tasks", color: "bg-[#5b43ae]", text: "text-[#5b43ae]" },
  { key: "communications", label: "Communications", color: "bg-[#7c67bd]", text: "text-[#7c67bd]" },
  { key: "social", label: "Social posts", color: "bg-[#937dde]", text: "text-[#937dde]" },
  { key: "calendar", label: "Calendar events", color: "bg-[#482896]", text: "text-[#482896]" },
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
    return (
      <div role={message.startsWith("Loading") ? "status" : "alert"} className="glass-panel p-12 text-center text-sm text-slate-400 max-w-xl mx-auto my-12">
        <p className="font-medium text-slate-300">{message}</p>
        {!message.startsWith("Loading") && (
          <button onClick={() => void loadAnalytics()} className="mt-3 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all">
            Retry Connection
          </button>
        )}
      </div>
    );
  }

  const peak = Math.max(1, ...data.timeline.flatMap((row) => metrics.map((metric) => Number(row[metric.key]))));

  return (
    <div className="space-y-7 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 p-8 rounded-3xl bg-[#22173e] text-white border border-white/10 shadow-lg relative overflow-hidden">
        <div className="architecture-glow absolute inset-0 pointer-events-none" />
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-2">
            <span className="eyebrow text-[#c8baf7]">Executive Telemetry</span>
            <span className="text-xs text-white/50 font-medium">• 7-Day Window</span>
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-normal text-white tracking-tight">
            Organization Analytics
          </h1>
          <p className="text-sm text-white/70 mt-1 max-w-xl font-normal">
            Real database telemetry for organization <span className="font-mono text-[#aa96ef] font-semibold">{data.organizationId}</span>.
          </p>
        </div>

        <button
          onClick={exportReport}
          className="relative z-10 flex items-center gap-2 rounded-full bg-[#5b43ae] hover:bg-[#4d379a] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-purple-950/40 transition-all cursor-pointer"
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total Tasks"
          value={data.tasks.total}
          detail={`${data.tasks.completed} completed`}
          icon={<CheckSquare className="w-4 h-4" />}
        />
        <MetricCard
          title="Communications"
          value={data.communications.total}
          detail="Stored dispatches"
          icon={<Mail className="w-4 h-4" />}
        />
        <MetricCard
          title="Social Posts"
          value={data.social.total}
          detail={`${data.social.published} published`}
          icon={<Share2 className="w-4 h-4" />}
        />
        <MetricCard
          title="Voice Operations"
          value={data.voice.total}
          detail={`${data.voice.queued} active or queued`}
          icon={<Mic className="w-4 h-4" />}
        />
      </div>

      {/* Daily Activity Chart Area */}
      <section className="soft-card bg-white border border-purple-100 p-8 shadow-sm rounded-3xl space-y-6">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
          <div>
            <h2 className="font-display text-xl font-medium text-[#21173d]">Daily Record Activity</h2>
            <p className="text-xs text-[#5f5871] mt-0.5">Records created per day across all four core domains.</p>
          </div>
          <div className="flex flex-wrap gap-4">
            {metrics.map((metric) => (
              <span key={metric.key} className="flex items-center gap-1.5 text-xs font-medium text-[#5f5871]">
                <span className={`h-2.5 w-2.5 rounded-full ${metric.color}`} />
                {metric.label}
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-4 pt-2">
          {data.timeline.map((row) => (
            <div key={row.day} className="grid grid-cols-[50px_1fr] items-center gap-4 p-2 rounded-xl hover:bg-purple-50/50 transition-colors">
              <span className="text-xs font-mono font-bold text-[#5f5871]">{row.day}</span>
              <div className="space-y-2">
                {metrics.map((metric) => {
                  const count = Number(row[metric.key]);
                  const percentage = count ? Math.max(4, (count / peak) * 100) : 0;
                  return (
                    <div key={metric.key} className="flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-purple-100/60">
                        <div
                          className={`h-full rounded-full ${metric.color} transition-all duration-500`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <span className="w-6 text-right font-mono text-[11px] font-semibold text-[#5f5871]">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  title,
  value,
  detail,
  icon,
}: {
  title: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="soft-card flex flex-col justify-between p-6 bg-white border border-purple-100 shadow-sm rounded-3xl min-h-[160px]">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold text-[#5f5871]">{title}</span>
        <div className="p-2 rounded-2xl bg-[#f1ecff] text-[#5b43ae]">{icon}</div>
      </div>
      <div>
        <span className="block font-display text-3xl font-medium tracking-tight text-[#21173d]">{value}</span>
        <p className="mt-1 text-xs text-[#777083]">{detail}</p>
      </div>
    </div>
  );
}
