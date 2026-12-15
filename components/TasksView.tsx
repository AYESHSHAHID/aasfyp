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
    <div className="space-y-7 pb-16">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 p-8 rounded-3xl bg-[#22173e] text-white border border-white/10 shadow-lg relative overflow-hidden">
        <div className="architecture-glow absolute inset-0 pointer-events-none" />
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-2">
            <span className="eyebrow text-[#c8baf7]">Task Orchestration</span>
            <span className="text-xs text-white/50 font-medium">• Postgres Synchronized</span>
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-normal text-white tracking-tight">
            Executive Task Command
          </h1>
          <p className="text-sm text-white/70 mt-1 max-w-xl font-normal">
            Autonomous multi-agent task tracking, priorities, and delegation.
          </p>
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="relative z-10 flex items-center gap-2 rounded-full bg-[#5b43ae] hover:bg-[#4d379a] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-purple-950/40 transition-all cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          Create Task
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="soft-card bg-white border border-purple-100 p-6 rounded-3xl shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs font-semibold text-[#5f5871]">Active Initiatives</span>
            <div className="p-2 rounded-2xl bg-[#f1ecff] text-[#5b43ae]">
              <span className="material-symbols-outlined text-[18px]">pending_actions</span>
            </div>
          </div>
          <div>
            <span className="font-display text-3xl font-medium tracking-tight text-[#21173d] block">{totalActive}</span>
            <span className="text-[11px] text-[#777083] font-medium mt-1 inline-block">
              Current organization tasks
            </span>
          </div>
        </div>

        <div className="soft-card bg-white border border-purple-100 p-6 rounded-3xl shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs font-semibold text-[#5f5871]">AI-Assisted Tasks</span>
            <div className="p-2 rounded-2xl bg-[#f1ecff] text-[#5b43ae]">
              <span className="material-symbols-outlined text-[18px]">smart_toy</span>
            </div>
          </div>
          <div>
            <span className="font-display text-3xl font-medium tracking-tight text-[#21173d] block">{automatedCount}</span>
            <span className="text-[11px] text-[#777083] font-medium mt-1 inline-block">
              Tagged for autonomous tracking
            </span>
          </div>
        </div>

        <div className="soft-card bg-white border border-purple-100 p-6 rounded-3xl shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs font-semibold text-[#5f5871]">Urgent Action</span>
            <div className="p-2 rounded-2xl bg-rose-50 text-rose-600">
              <span className="material-symbols-outlined text-[18px]">warning</span>
            </div>
          </div>
          <div>
            <span className="font-display text-3xl font-medium tracking-tight text-rose-700 block">{urgentCount}</span>
            <span className="text-[11px] text-rose-600/80 font-medium mt-1 inline-block">
              Executive attention required
            </span>
          </div>
        </div>

        <div className="soft-card bg-white border border-purple-100 p-6 rounded-3xl shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs font-semibold text-[#5f5871]">Completed</span>
            <div className="p-2 rounded-2xl bg-emerald-50 text-emerald-600">
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
            </div>
          </div>
          <div>
            <span className="font-display text-3xl font-medium tracking-tight text-emerald-700 block">{completedCount}</span>
            <span className="text-[11px] text-emerald-600/80 font-medium mt-1 inline-block">
              Successfully finished
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="soft-card bg-white border border-purple-100 p-4 rounded-2xl shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <span className="material-symbols-outlined absolute left-3 top-2.5 text-[#777083] text-[18px]">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks, categories, or keywords..."
            className="w-full bg-[#faf9fc] border border-purple-100 rounded-xl pl-10 pr-4 py-2 text-xs text-[#21173d] placeholder-[#777083]/60 focus:outline-none focus:border-[#5b43ae]"
          />
        </div>

        {/* Status Filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          {["all", "todo", "in_progress", "review", "completed"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize transition-all ${
                statusFilter === st
                  ? "bg-[#5b43ae] text-white shadow-sm"
                  : "text-[#5f5871] hover:bg-purple-50"
              }`}
            >
              {st === "all" ? "All Status" : st.replace("_", " ")}
            </button>
          ))}
        </div>

        {/* Priority Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#5f5871] hidden lg:inline font-medium">Priority:</span>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-[#faf9fc] border border-purple-100 text-xs text-[#21173d] rounded-xl px-3 py-1.5 focus:outline-none focus:border-[#5b43ae]"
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
          <div className="soft-card bg-white border border-purple-100 p-10 text-center text-sm text-[#777083] rounded-3xl shadow-sm">Loading tasks...</div>
        ) : message ? (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-center text-xs font-semibold text-rose-700" role="alert">{message}<button onClick={() => void loadTasks()} className="ml-3 underline font-bold">Retry</button></div>
        ) : filteredTasks.length === 0 ? (
          <div className="soft-card bg-white border border-purple-100 p-12 text-center rounded-3xl shadow-sm">
            <span className="material-symbols-outlined text-[48px] text-[#aa96ef] mb-3 block">
              task_alt
            </span>
            <p className="font-display text-lg font-medium text-[#21173d]">No tasks match your filter criteria.</p>
            <p className="text-xs text-[#5f5871] mt-1">Try resetting filters or create a new task initiative.</p>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const isCompleted = task.status === "completed";
            return (
              <div
                key={task.id}
                className={`soft-card bg-white border border-purple-100 p-5 rounded-2xl shadow-sm transition-all hover:border-purple-200 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isCompleted ? "opacity-60 bg-[#faf9fc]" : ""
                }`}
              >
                {/* Left check & details */}
                <div className="flex items-start gap-4">
                  <button
                    onClick={() => toggleTaskStatus(task)}
                    className={`w-6 h-6 rounded-lg mt-0.5 flex items-center justify-center border transition-all ${
                      isCompleted
                        ? "bg-[#5b43ae] border-[#5b43ae] text-white"
                        : "border-purple-200 hover:border-[#5b43ae] text-transparent"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px] font-bold">check</span>
                  </button>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-semibold tracking-tight transition-colors ${
                          isCompleted ? "line-through text-[#777083]" : "text-[#21173d]"
                        }`}
                      >
                        {task.title}
                      </span>

                      {/* Priority Badge */}
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          task.priority === "urgent"
                            ? "bg-rose-100 text-rose-800"
                            : task.priority === "high"
                            ? "bg-amber-100 text-amber-800"
                            : task.priority === "normal"
                            ? "bg-purple-100 text-purple-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {task.priority}
                      </span>

                      {/* Automated Badge */}
                      {task.isAutomated && (
                        <span className="px-2 py-0.5 rounded-full bg-[#f1ecff] text-[#5b43ae] border border-purple-200 text-[10px] font-semibold flex items-center gap-1">
                          <span className="material-symbols-outlined text-[12px]">smart_toy</span>
                          AI Tagged
                        </span>
                      )}

                      {/* Category Badge */}
                      {task.category && (
                        <span className="text-[11px] text-[#5f5871] bg-purple-50 px-2 py-0.5 rounded-full font-medium">
                          {task.category}
                        </span>
                      )}
                    </div>

                    {task.description && (
                      <p className="text-xs text-[#5f5871] leading-relaxed max-w-3xl">
                        {task.description}
                      </p>
                    )}

                    <div className="flex items-center gap-4 text-[11px] text-[#777083] pt-1 font-medium">
                      <span className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px] text-[#5b43ae]">schedule</span>
                        {task.dueAt ? new Date(task.dueAt).toLocaleDateString() : "No due date"}
                      </span>
                      {task.assignee && (
                        <span className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">person</span>
                          {task.assignee}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-2 self-end md:self-center">
                  <button
                    onClick={() => toggleTaskStatus(task)}
                    className="px-3 py-1.5 rounded-full border border-purple-200 hover:bg-purple-50 text-xs font-semibold text-[#5b43ae] transition-colors"
                  >
                    {isCompleted ? "Reopen" : "Complete"}
                  </button>
                  <button
                    onClick={() => deleteTask(task.id)}
                    disabled={busy}
                    className="p-1.5 rounded-full text-[#777083] hover:text-rose-600 hover:bg-rose-50 transition-colors"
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
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg p-7 rounded-3xl bg-white border border-purple-100 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center border-b border-purple-50 pb-3">
              <h2 className="font-display text-xl font-medium text-[#21173d] flex items-center gap-2">
                <span className="material-symbols-outlined text-[#5b43ae]">add_task</span>
                New Executive Task
              </h2>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-[#777083] hover:text-[#21173d] p-1 rounded-full hover:bg-purple-50"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#5f5871] mb-1">Task Title *</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Audit Q4 Cloud Spend & Reserved Instances"
                  className="w-full bg-[#faf9fc] border border-purple-100 rounded-xl px-3.5 py-2.5 text-xs text-[#21173d] placeholder-[#777083]/60 focus:outline-none focus:border-[#5b43ae]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5f5871] mb-1">Description</label>
                <textarea
                  rows={3}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Specific executive criteria, background context, or deliverables..."
                  className="w-full bg-[#faf9fc] border border-purple-100 rounded-xl px-3.5 py-2.5 text-xs text-[#21173d] placeholder-[#777083]/60 focus:outline-none focus:border-[#5b43ae]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#5f5871] mb-1">Priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) =>
                      setNewPriority(e.target.value as "urgent" | "high" | "normal" | "low")
                    }
                    className="w-full bg-[#faf9fc] border border-purple-100 rounded-xl px-3.5 py-2.5 text-xs text-[#21173d] focus:outline-none focus:border-[#5b43ae]"
                  >
                    <option value="urgent">Urgent</option>
                    <option value="high">High</option>
                    <option value="normal">Normal</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5f5871] mb-1">Category</label>
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="e.g. Governance, Finance, AI"
                    className="w-full bg-[#faf9fc] border border-purple-100 rounded-xl px-3.5 py-2.5 text-xs text-[#21173d] focus:outline-none focus:border-[#5b43ae]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5f5871] mb-1">Due Date</label>
                <input
                  type="date"
                  value={newDueAt}
                  onChange={(e) => setNewDueAt(e.target.value)}
                  className="w-full bg-[#faf9fc] border border-purple-100 rounded-xl px-3.5 py-2.5 text-xs text-[#21173d] focus:outline-none focus:border-[#5b43ae]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-5 py-2 rounded-full border border-purple-200 text-xs font-semibold text-[#5f5871] hover:bg-purple-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2 rounded-full bg-[#5b43ae] hover:bg-[#4d379a] text-white text-xs font-bold transition-all shadow-md shadow-purple-950/20"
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
