"use client";

import { useEffect, useState } from "react";
import { generateAIText } from "@/lib/ai-client";

interface TaskItem {
  id: string;
  title: string;
  description: string;
  status: "todo" | "in_progress" | "review" | "completed";
  priority: "urgent" | "high" | "normal" | "low";
  dueAt: string | null;
  isAutomated: boolean;
  category: string;
  assignee: string;
}

export default function TasksView() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);

  // New task form state
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPriority, setNewPriority] = useState<"urgent" | "high" | "normal" | "low">("high");
  const [newCategory, setNewCategory] = useState("Executive Strategy");
  const [newIsAutomated, setNewIsAutomated] = useState(false);
  const [newDueAt, setNewDueAt] = useState("");

  const loadTasks = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/tasks");
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not load tasks.");
      setTasks((result.data as Record<string, unknown>[]).map((task) => ({
        ...task,
        status: task.status === "done" ? "completed" : task.status,
        dueAt: typeof task.dueAt === "string" ? task.dueAt : null,
        isAutomated: task.isAutomated === true,
        category: typeof task.category === "string" ? task.category : "General",
        assignee: typeof task.assignee === "string" ? task.assignee : "Unassigned",
      })) as TaskItem[]);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load tasks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTasks();
  }, []);

  const mutateTask = async (id: string, method: "PATCH" | "DELETE", body?: Record<string, unknown>) => {
    setBusy(true);
    try {
      const response = await fetch(`/api/tasks/${id}`, {
        method,
        headers: { "Idempotency-Key": crypto.randomUUID(), ...(body ? { "Content-Type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not update task.");
      await loadTasks();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update task.");
    } finally {
      setBusy(false);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    const matchesStatus = statusFilter === "all" || t.status === statusFilter;
    const matchesPriority = priorityFilter === "all" || t.priority === priorityFilter;
    const matchesSearch =
      searchQuery.trim() === "" ||
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesPriority && matchesSearch;
  });

  const toggleTaskStatus = (task: TaskItem) => {
    const nextStatus = task.status === "completed" ? "in_progress" : "done";
    void mutateTask(task.id, "PATCH", { status: nextStatus });
  };

  const deleteTask = (id: string) => {
    void mutateTask(id, "DELETE");
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setBusy(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDescription.trim(),
          priority: newPriority,
          dueAt: newDueAt ? new Date(`${newDueAt}T23:59:00`).toISOString() : null,
          category: newCategory,
          isAutomated: newIsAutomated,
          assignee: newIsAutomated ? "AI-assisted" : "Unassigned",
          status: "todo",
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not create task.");
      setNewTitle("");
      setNewDescription("");
      setIsAddModalOpen(false);
      await loadTasks();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create task.");
    } finally {
      setBusy(false);
    }
  };

  const totalActive = tasks.filter((t) => t.status !== "completed").length;
  const automatedCount = tasks.filter((t) => t.isAutomated).length;
  const urgentCount = tasks.filter((t) => t.priority === "urgent" && t.status !== "completed").length;
  const completedCount = tasks.filter((t) => t.status === "completed").length;

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <span className="material-symbols-outlined text-[#8781ff] text-[32px]">task_alt</span>
            Executive Task Command
          </h1>
          <p className="text-xs text-[#c7c4d8]">Organization tasks loaded from PostgreSQL. AI can draft task descriptions, but does not execute work.</p>
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-[#8781ff] text-[#100069] text-xs font-bold uppercase tracking-wider hover:bg-[#c4c0ff] transition-all flex items-center gap-2 shadow-lg"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          Create Task
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-panel p-5 flex flex-col justify-between">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-[#c7c4d8]">Active Initiatives</span>
            <span className="material-symbols-outlined text-[#00e3fd]">pending_actions</span>
          </div>
          <div>
            <span className="text-3xl font-extrabold text-white block">{totalActive}</span>
            <span className="text-[11px] text-[#00e3fd] font-semibold mt-1 inline-block">
              Current organization task count
            </span>
          </div>
        </div>

        <div className="glass-panel p-5 flex flex-col justify-between">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-[#c7c4d8]">AI-Assisted Tasks</span>
            <span className="material-symbols-outlined text-[#c4c0ff]">smart_toy</span>
          </div>
          <div>
            <span className="text-3xl font-extrabold text-white block">{automatedCount}</span>
            <span className="text-[11px] text-[#c4c0ff] font-semibold mt-1 inline-block">
              Tagged for AI assistance; no tasks execute automatically
            </span>
          </div>
        </div>

        <div className="glass-panel p-5 flex flex-col justify-between">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-[#c7c4d8]">Urgent Action Required</span>
            <span className="material-symbols-outlined text-[#ffb4ab]">warning</span>
          </div>
          <div>
            <span className="text-3xl font-extrabold text-[#ffb4ab] block">{urgentCount}</span>
            <span className="text-[11px] text-[#ffb4ab]/80 font-semibold mt-1 inline-block">
              Immediate Executive Attention
            </span>
          </div>
        </div>

        <div className="glass-panel p-5 flex flex-col justify-between">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-[#c7c4d8]">Completed This Cycle</span>
            <span className="material-symbols-outlined text-[#ffb785]">check_circle</span>
          </div>
          <div>
            <span className="text-3xl font-extrabold text-white block">{completedCount}</span>
            <span className="text-[11px] text-[#ffb785] font-semibold mt-1 inline-block">
              Tasks marked complete
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-panel p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <span className="material-symbols-outlined absolute left-3 top-2.5 text-[#c7c4d8] text-[18px]">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks, categories, or keywords..."
            className="w-full bg-[#1b1b24]/60 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-[#c7c4d8]/50 focus:outline-none focus:border-[#8781ff]"
          />
        </div>

        {/* Status Filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          {["all", "todo", "in_progress", "review", "completed"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                statusFilter === st
                  ? "bg-[#8781ff] text-[#100069]"
                  : "bg-[#1b1b24]/60 text-[#c7c4d8] hover:text-white hover:bg-white/5"
              }`}
            >
              {st === "all" ? "All Status" : st.replace("_", " ")}
            </button>
          ))}
        </div>

        {/* Priority Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#c7c4d8] hidden lg:inline">Priority:</span>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-[#1b1b24] border border-white/10 text-xs text-white rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#8781ff]"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {/* Task List */}
      <div className="space-y-3">
        {loading ? (
          <div className="glass-panel p-8 text-center text-sm text-[#c7c4d8]">Loading tasks...</div>
        ) : message ? (
          <div className="glass-panel p-8 text-center text-sm text-[#ffb4ab]" role="alert">{message}<button onClick={() => void loadTasks()} className="ml-3 underline">Retry</button></div>
        ) : filteredTasks.length === 0 ? (
          <div className="glass-panel p-12 text-center">
            <span className="material-symbols-outlined text-[48px] text-[#c7c4d8]/40 mb-3 block">
              task_alt
            </span>
            <p className="text-sm font-semibold text-white">No tasks match your filter criteria.</p>
            <p className="text-xs text-[#c7c4d8] mt-1">Try resetting filters or create a new initiative.</p>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const isCompleted = task.status === "completed";
            return (
              <div
                key={task.id}
                className={`glass-panel p-5 transition-all hover:border-white/20 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isCompleted ? "opacity-60 bg-[#13121b]/40" : ""
                }`}
              >
                {/* Left check & details */}
                <div className="flex items-start gap-4">
                  <button
                    onClick={() => toggleTaskStatus(task)}
                    className={`w-6 h-6 rounded-lg mt-0.5 flex items-center justify-center border transition-all ${
                      isCompleted
                        ? "bg-[#00e3fd] border-[#00e3fd] text-[#06141a]"
                        : "border-white/30 hover:border-[#8781ff] text-transparent"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px] font-bold">check</span>
                  </button>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-bold ${
                          isCompleted ? "line-through text-[#c7c4d8]" : "text-white"
                        }`}
                      >
                        {task.title}
                      </span>

                      {/* Priority Tag */}
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          task.priority === "urgent"
                            ? "bg-[#ffb4ab]/20 text-[#ffb4ab] border border-[#ffb4ab]/30"
                            : task.priority === "high"
                            ? "bg-[#ffb785]/20 text-[#ffb785] border border-[#ffb785]/30"
                            : "bg-white/10 text-[#c7c4d8]"
                        }`}
                      >
                        {task.priority}
                      </span>

                      {/* Automated Badge */}
                      {task.isAutomated && (
                        <span className="px-2 py-0.5 rounded bg-[#8781ff]/20 text-[#c4c0ff] border border-[#8781ff]/30 text-[10px] font-semibold flex items-center gap-1">
                          <span className="material-symbols-outlined text-[12px]">smart_toy</span>
                          Jarvis Autonomous
                        </span>
                      )}

                      {/* Category Tag */}
                      <span className="text-[11px] text-[#c7c4d8]/70 bg-white/5 px-2 py-0.5 rounded">
                        {task.category}
                      </span>
                    </div>

                    <p className="text-xs text-[#c7c4d8] leading-relaxed max-w-3xl">
                      {task.description}
                    </p>

                    <div className="flex items-center gap-4 text-[11px] text-[#c7c4d8]/70 pt-1">
                      <span className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">schedule</span>
                        {task.dueAt ? new Date(task.dueAt).toLocaleString() : "No due date"}
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">person</span>
                        {task.assignee}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-2 self-end md:self-center">
                  <button
                    onClick={() => toggleTaskStatus(task)}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-white transition-colors"
                  >
                    {isCompleted ? "Reopen" : "Complete"}
                  </button>
                  <button
                    onClick={() => deleteTask(task.id)}
                    disabled={busy}
                    className="p-1.5 rounded-lg text-[#c7c4d8] hover:text-[#ffb4ab] hover:bg-[#ffb4ab]/10 transition-colors"
                    title="Delete Task"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Task Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg p-6 rounded-2xl border border-white/20 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center border-b border-white/10 pb-3">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <span className="material-symbols-outlined text-[#8781ff]">add_task</span>
                New Executive Task
              </h2>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-[#c7c4d8] hover:text-white p-1 rounded-lg"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-white mb-1">Task Title *</label>
                <input
                  type="date"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Audit Q4 Cloud Spend & Reserved Instances"
                  className="w-full bg-[#1b1b24] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-[#c7c4d8]/50 focus:outline-none focus:border-[#8781ff]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-white mb-1">Description</label>
                <textarea
                  rows={3}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Specific executive criteria, background context, or deliverables..."
                  className="w-full bg-[#1b1b24] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-[#c7c4d8]/50 focus:outline-none focus:border-[#8781ff]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-white mb-1">Priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) =>
                      setNewPriority(e.target.value as "urgent" | "high" | "normal" | "low")
                    }
                    className="w-full bg-[#1b1b24] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#8781ff]"
                  >
                    <option value="urgent">Urgent</option>
                    <option value="high">High</option>
                    <option value="normal">Normal</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-white mb-1">Category</label>
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="e.g. Governance, Finance, AI"
                    className="w-full bg-[#1b1b24] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#8781ff]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-white mb-1">Due Date</label>
                <input
                  type="date"
                  value={newDueAt}
                  onChange={(e) => setNewDueAt(e.target.value)}
                  className="w-full bg-[#1b1b24] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#8781ff]"
                />
              </div>

              <button
                type="button"
                disabled={busy || !newTitle.trim()}
                onClick={async () => {
                  setBusy(true);
                  try {
                    setNewDescription(await generateAIText(`Write a concise, actionable task description for this task. Do not claim the task is already completed. Task: ${newTitle}`));
                    setMessage("");
                  } catch (error) {
                    setMessage(error instanceof Error ? error.message : "Could not generate task description.");
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-[#c4c0ff] disabled:opacity-50"
              >
                Draft description with AI
              </button>

              {/* Delegate to Jarvis Toggle */}
              <div className="p-3 rounded-xl bg-[#8781ff]/10 border border-[#8781ff]/30 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#c4c0ff]">smart_toy</span>
                  <div>
                    <p className="text-xs font-bold text-white">Delegate to Jarvis Autonomous AI</p>
                    <p className="text-[11px] text-[#c7c4d8]">
                      Mark this task for AI-assisted tracking. No background execution is enabled.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={newIsAutomated}
                  onChange={(e) => setNewIsAutomated(e.target.checked)}
                  className="w-4 h-4 accent-[#8781ff] cursor-pointer"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-[#c7c4d8] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 rounded-xl bg-[#8781ff] hover:bg-[#c4c0ff] text-[#100069] text-xs font-bold uppercase tracking-wider transition-colors shadow-lg"
                >
                  {busy ? "Saving..." : "Add Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
