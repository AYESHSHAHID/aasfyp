"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Sparkles,
  Inbox,
  Share2,
  ArrowUpRight,
  TrendingUp,
  RefreshCw,
  ChevronRight
} from "lucide-react";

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
    return (
      <div className="soft-card p-12 text-center text-sm text-[#5f5871] max-w-xl mx-auto my-12" role={message.startsWith("Loading") ? "status" : "alert"}>
        <div className="flex flex-col items-center justify-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#e9e1fb] flex items-center justify-center text-[#5b43ae]">
            <RefreshCw className={`w-6 h-6 ${message.startsWith("Loading") ? "animate-spin" : ""}`} />
          </div>
          <p className="font-medium text-[#21173d]">{message}</p>
          {!message.startsWith("Loading") && (
            <button
              onClick={() => void loadDashboard()}
              className="button-primary text-xs py-2 px-5 min-h-[38px] flex items-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry Sync
            </button>
          )}
        </div>
      </div>
    );
  }

  const completion = Math.min(100, Math.max(0, dashboard.taskLoad.completionPercent));
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });

  return (
    <div className="space-y-7 pb-16">
      {/* Hero Welcome Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-8 rounded-3xl bg-[#22173e] text-white border border-white/10 shadow-lg relative overflow-hidden">
        <div className="architecture-glow absolute inset-0 pointer-events-none" />
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-2">
            <span className="eyebrow text-[#c8baf7]">
              Workspace Overview
            </span>
            <span className="text-xs text-white/50 font-medium">• {today}</span>
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-normal text-white tracking-tight">
            Autonomous Executive Hub
          </h1>
          <p className="text-sm text-white/70 mt-1.5 max-w-xl font-normal">
            Live telemetry & agent workflows synchronized for organization <span className="font-mono text-[#aa96ef] font-semibold">{dashboard.organizationId}</span>.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-3">
          <button
            onClick={() => void loadDashboard()}
            className="rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-4 py-2 text-xs font-semibold text-white transition-all flex items-center gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Top 4 Quick Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Active Tasks */}
        <div className="soft-card min-h-[160px] p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="eyebrow">Active Tasks</span>
            <div className="p-2 rounded-xl bg-[#e9e1fb] text-[#5b43ae]">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-4xl font-normal text-[#21173d] tracking-tight">{dashboard.taskLoad.remaining}</span>
              <span className="text-xs font-semibold text-emerald-600 flex items-center">
                <TrendingUp className="w-3 h-3 mr-0.5" /> {completion}% done
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full bg-[#f0eaff] rounded-full overflow-hidden">
              <div className="h-full bg-[#5b43ae] rounded-full transition-all" style={{ width: `${completion}%` }} />
            </div>
          </div>
        </div>

        {/* Calendar Events */}
        <div className="soft-card min-h-[160px] p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="eyebrow">Scheduled Agenda</span>
            <div className="p-2 rounded-xl bg-[#e9e1fb] text-[#5b43ae]">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-4xl font-normal text-[#21173d] tracking-tight">{dashboard.schedule.length}</span>
              <span className="text-xs font-medium text-[#777083]">items today</span>
            </div>
            <p className="text-xs text-[#777083] mt-2 truncate">
              {dashboard.schedule[0] ? `Next: ${dashboard.schedule[0].title}` : "No immediate meetings"}
            </p>
          </div>
        </div>

        {/* Priority Communications */}
        <div className="soft-card min-h-[160px] p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="eyebrow">Communications</span>
            <div className="p-2 rounded-xl bg-[#e9e1fb] text-[#5b43ae]">
              <Inbox className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-4xl font-normal text-[#21173d] tracking-tight">{dashboard.priorityCommunications.length}</span>
              <span className="text-xs font-semibold text-amber-600">pending</span>
            </div>
            <p className="text-xs text-[#777083] mt-2 truncate">
              {dashboard.priorityCommunications[0] ? `From: ${dashboard.priorityCommunications[0].sender}` : "All clear"}
            </p>
          </div>
        </div>

        {/* Social Content Pipeline */}
        <div className="soft-card min-h-[160px] p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="eyebrow">Content Pipeline</span>
            <div className="p-2 rounded-xl bg-[#e9e1fb] text-[#5b43ae]">
              <Share2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-4xl font-normal text-[#21173d] tracking-tight">{dashboard.contentPipeline.length}</span>
              <span className="text-xs font-medium text-[#5b43ae]">posts in queue</span>
            </div>
            <p className="text-xs text-[#777083] mt-2 truncate">
              Multi-channel drafts ready
            </p>
          </div>
        </div>
      </div>

      {/* Main Grid: Schedule & Tasks & Intelligence */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Agenda & Communications */}
        <div className="lg:col-span-2 space-y-6">
          {/* Upcoming Schedule */}
          <section className="soft-card p-6 sm:p-8">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-[#e9e1fb] text-[#5b43ae]">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-2xl text-[#21173d]">Today&apos;s Agenda</h2>
                  <p className="text-xs text-[#777083]">Time-blocked executive schedule</p>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#5b43ae] hover:underline cursor-pointer flex items-center">
                View Calendar <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
              </span>
            </div>

            {dashboard.schedule.length > 0 ? (
              <div className="space-y-3">
                {dashboard.schedule.map((item) => (
                  <div
                    key={`${item.time}-${item.title}`}
                    className="flex items-center justify-between p-4 rounded-2xl bg-[#faf9fe] border border-[#553e85]/10 hover:border-[#553e85]/20 transition-all group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-1.5 h-10 rounded-full bg-[#5b43ae] shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#5b43ae] bg-[#e9e1fb] px-2.5 py-0.5 rounded-full">
                          {item.time}
                        </span>
                        <h3 className="text-sm font-semibold text-[#21173d] mt-1 truncate">{item.title}</h3>
                        {item.location && (
                          <p className="text-xs text-[#777083] truncate mt-0.5">
                            📍 {item.location}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="px-3 py-1.5 text-xs font-semibold text-[#5b43ae] bg-white rounded-full border border-[#553e85]/15 group-hover:bg-[#5b43ae] group-hover:text-white transition-all shrink-0">
                      View
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center rounded-2xl bg-[#faf9fe] border border-dashed border-[#553e85]/20">
                <Calendar className="w-8 h-8 text-[#5b43ae]/40 mx-auto mb-2" />
                <p className="text-xs font-semibold text-[#21173d]">No scheduled meetings for today.</p>
                <p className="text-xs text-[#777083] mt-1">Enjoy the focus time or schedule an initiative.</p>
              </div>
            )}
          </section>

          {/* Recent Communications */}
          <section className="soft-card p-6 sm:p-8">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-[#e9e1fb] text-[#5b43ae]">
                  <Inbox className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-2xl text-[#21173d]">Recent Communications</h2>
                  <p className="text-xs text-[#777083]">Incoming priority dispatches</p>
                </div>
              </div>
            </div>

            {dashboard.priorityCommunications.length > 0 ? (
              <div className="space-y-3">
                {dashboard.priorityCommunications.map((item, index) => (
                  <article
                    key={`${item.sender}-${index}`}
                    className="flex items-start gap-3.5 p-4 rounded-2xl bg-[#faf9fe] border border-[#553e85]/10 hover:border-[#553e85]/20 transition-all"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#5b43ae] text-xs font-bold text-white shadow-sm">
                      {item.initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate text-xs font-bold text-[#21173d]">{item.sender}</h3>
                        <span className="text-[10px] text-[#777083] font-medium shrink-0">{item.age}</span>
                      </div>
                      <p className="text-xs text-[#5f5871] mt-1 line-clamp-1">{item.preview}</p>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center rounded-2xl bg-[#faf9fe] border border-dashed border-[#553e85]/20">
                <Inbox className="w-8 h-8 text-[#5b43ae]/40 mx-auto mb-2" />
                <p className="text-xs font-semibold text-[#21173d]">All communications processed.</p>
              </div>
            )}
          </section>
        </div>

        {/* Right Column (1 Col): AI Signals & Content */}
        <div className="space-y-6">
          {/* AI Signals & Insights */}
          <section className="soft-card p-6 relative overflow-hidden">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="p-2 rounded-xl bg-[#5b43ae] text-white">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-xl text-[#21173d]">Jarvis Intelligence</h2>
                <p className="text-[10px] text-[#777083]">Real-time organizational signals</p>
              </div>
            </div>

            {dashboard.insights.length > 0 ? (
              <div className="space-y-3">
                {dashboard.insights.map((item, index) => (
                  <div
                    key={`${item.message}-${index}`}
                    className="p-3.5 rounded-xl bg-[#f5f1fc] border border-[#553e85]/15 text-xs text-[#21173d]"
                  >
                    <div className="flex items-start gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-[#5b43ae] shrink-0 mt-0.5" />
                      <p className="leading-relaxed">{item.message}</p>
                    </div>
                    {item.action && (
                      <button className="mt-2 text-[10px] font-bold text-[#5b43ae] hover:underline flex items-center gap-1 transition-colors">
                        Execute: {item.action} <ChevronRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center rounded-xl bg-[#faf9fe]">
                <p className="text-xs text-[#777083]">No active alerts. Operational telemetry nominal.</p>
              </div>
            )}
          </section>

          {/* Social Drafts & Pipeline */}
          <section className="soft-card p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#5b43ae]" />
                <h2 className="font-display text-xl text-[#21173d]">Social Pipeline</h2>
              </div>
              <span className="eyebrow text-[#765fbd]">
                {dashboard.contentPipeline.length} queued
              </span>
            </div>

            {dashboard.contentPipeline.length > 0 ? (
              <div className="space-y-2.5">
                {dashboard.contentPipeline.map((item, index) => (
                  <div
                    key={`${item.title}-${index}`}
                    className="p-3 rounded-xl bg-[#faf9fe] border border-[#553e85]/10 flex items-center justify-between gap-3 hover:bg-white transition-all"
                  >
                    <p className="text-xs text-[#21173d] font-medium line-clamp-1">{item.title}</p>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider shrink-0 ${
                        item.status === "Scheduled"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#777083] text-center py-6">No scheduled social campaigns.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}