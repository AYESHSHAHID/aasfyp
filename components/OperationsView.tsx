"use client";

import { useEffect, useState } from "react";

type Job = {
  id: string;
  topic: string;
  status: "failed" | "dead_letter";
  attempts: number;
  max_attempts: number;
  last_error: string | null;
};

export default function OperationsView() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  async function loadJobs() {
    const response = await fetch("/api/jobs");
    const body = await response.json();
    setJobs(body.data ?? []);
    setLoading(false);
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
    <section className="space-y-6 pb-12">
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Operations</h1>
        <p className="text-xs text-[#c7c4d8]">Inspect and safely replay failed background work.</p>
      </div>
      {message && <p className="text-sm text-[#00e3fd]">{message}</p>}
      <div className="glass-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-bold text-white">Failed jobs</h2>
            <p className="text-xs text-[#c7c4d8]">Dead-lettered jobs require an explicit operator retry.</p>
          </div>
          <span className="text-xs text-[#c7c4d8]">{jobs.length} visible</span>
        </div>
        {loading ? <p className="p-5 text-sm text-[#c7c4d8]">Loading jobs...</p> : jobs.length === 0 ? <p className="p-5 text-sm text-[#c7c4d8]">No failed jobs.</p> : (
          <div className="divide-y divide-white/10">
            {jobs.map((job) => (
              <div key={job.id} className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-white">{job.topic}</span>
                    <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${job.status === "dead_letter" ? "bg-[#ffb4ab]/15 text-[#ffb4ab]" : "bg-[#ffb785]/15 text-[#ffb785]"}`}>{job.status.replace("_", " ")}</span>
                  </div>
                  <p className="mt-1 truncate text-xs text-[#c7c4d8]">{job.last_error ?? "No error recorded"}</p>
                  <p className="mt-2 text-[11px] text-[#c7c4d8]/70">{job.attempts} of {job.max_attempts} attempts</p>
                </div>
                <button onClick={() => retryJob(job.id)} className="rounded-lg bg-[#8781ff] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#100069] hover:bg-[#c4c0ff]">Retry job</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}