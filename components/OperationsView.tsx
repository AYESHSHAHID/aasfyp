"use client";

import { useEffect, useState } from "react";
import AgentOrchestrator from "@/components/AgentOrchestrator";
import { Cpu, RefreshCw, Layers } from "lucide-react";

type Job = {
  id: string;
  topic: string;
  status: "failed" | "dead_letter";
  attempts: number;
  max_attempts: number;
  last_error: string | null;
};

export default function OperationsView() {
  const [activeSubTab, setActiveSubTab] = useState<"orchestrator" | "jobs">("orchestrator");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  async function loadJobs() {
    try {
      const response = await fetch("/api/jobs");
      const body = await response.json();
      setJobs(body.data ?? []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadJobs().catch(() => setLoading(false));
  }, []);

  async function retryJob(jobId: string) {
    setMessage("");
    const response = await fetch("/api/jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId }),
    });
    if (response.ok) {
      setMessage("Job queued for another attempt.");
      await loadJobs();
    } else {
      setMessage("The job could not be retried.");
    }
  }

  return (
    <section className="space-y-6 pb-12 animate-fade-in">
      {/* Top Banner Navigation Switcher */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#22173e] via-[#2c1e4f] to-[#12082d] p-6 text-white shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-purple-200 backdrop-blur-sm">
              System Execution
            </span>
            <h1 className="mt-2 text-2xl lg:text-3xl font-display tracking-tight text-white flex items-center gap-3">
              Operations & Intelligence
            </h1>
            <p className="mt-1 text-xs text-purple-200/80">
              Real-time multi-agent orchestration, function calling, and asynchronous background worker queues.
            </p>
          </div>

          <div className="flex items-center gap-2 p-1.5 rounded-xl bg-white/10 border border-white/15 backdrop-blur-sm">
            <button
              onClick={() => setActiveSubTab("orchestrator")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeSubTab === "orchestrator"
                  ? "bg-[#5b43ae] text-white shadow-sm"
                  : "text-purple-200 hover:text-white"
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Agent Orchestrator</span>
            </button>

            <button
              onClick={() => setActiveSubTab("jobs")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeSubTab === "jobs"
                  ? "bg-[#5b43ae] text-white shadow-sm"
                  : "text-purple-200 hover:text-white"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Queue Workers ({jobs.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Orchestrator Tab */}
      {activeSubTab === "orchestrator" && <AgentOrchestrator />}

      {/* Dead-Letter / Job Queue Tab */}
      {activeSubTab === "jobs" && (
        <div className="space-y-4">
          {message && (
            <div className="p-3.5 rounded-xl bg-purple-50 border border-purple-200 text-xs font-medium text-[#5b43ae]">
              {message}
            </div>
          )}

          <div className="soft-card rounded-2xl bg-white border border-purple-100 overflow-hidden shadow-sm">
            <div className="flex items-center justify-between border-b border-purple-100 px-6 py-4 bg-[#faf9fc]">
              <div>
                <h2 className="font-bold text-[#22173e] text-sm">Background Worker Queue</h2>
                <p className="text-xs text-[#564f68]">
                  Dead-lettered jobs require explicit operator retry to re-enter pipeline execution.
                </p>
              </div>
              <button
                onClick={() => {
                  setLoading(true);
                  void loadJobs();
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-xs font-bold text-[#5b43ae] border border-purple-200 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
            </div>

            {loading ? (
              <p className="p-6 text-sm text-[#564f68]">Loading jobs...</p>
            ) : jobs.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mx-auto font-bold">
                  ✓
                </div>
                <p className="text-sm font-bold text-[#22173e]">All Worker Pipelines Healthy</p>
                <p className="text-xs text-[#564f68]">No failed or dead-lettered jobs in queue.</p>
              </div>
            ) : (
              <div className="divide-y divide-purple-100">
                {jobs.map((job) => (
                  <div key={job.id} className="flex items-center justify-between p-5 hover:bg-purple-50/30 transition-colors">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-[#22173e]">{job.topic}</span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          {job.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#564f68]">
                        Attempts: {job.attempts}/{job.max_attempts}
                      </p>
                      {job.last_error && (
                        <p className="text-xs font-mono text-rose-600 max-w-xl truncate">
                          {job.last_error}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => retryJob(job.id)}
                      className="px-4 py-2 rounded-xl bg-[#5b43ae] hover:bg-[#482896] text-xs font-bold text-white shadow-sm transition-colors"
                    >
                      Retry Job
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
