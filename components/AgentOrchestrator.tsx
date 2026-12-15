"use client";

import { useState } from "react";
import {
  Sparkles,
  Send,
  Loader2,
  Cpu,
  CheckCircle2,
  AlertCircle,
  Clock,
  Layers,
  ChevronRight,
  Terminal,
  Activity,
  CheckSquare,
  Share2,
  Calendar,
  Mail,
  BarChart3,
  Brain,
  Film,
  MessageSquare,
  Globe,
  Target,
  Zap,
  Play,
  RotateCcw,
  Volume2,
} from "lucide-react";
import { AGENT_REGISTRY, type AgentProfile } from "@/lib/agents/registry";
import {
  executeAgentIntent,
  approvePendingAction,
  rejectPendingAction,
} from "@/lib/orchestrator-client";
import type { ActionPreview, OrchestratorResult, ToolCall, ToolResult } from "@/lib/agents/types";
import ActionApprovalDrawer from "./ActionApprovalDrawer";

const iconMap: Record<string, React.ElementType> = {
  ArcReactor: Cpu,
  CheckSquare: CheckSquare,
  Share2: Share2,
  Calendar: Calendar,
  Mail: Mail,
  BarChart3: BarChart3,
  Brain: Brain,
  Film: Film,
  MessageSquare: MessageSquare,
  Globe: Globe,
  Target: Target,
};

const PRESETS = [
  {
    label: "Hermes Lead Qualification & Ingestion",
    icon: Target,
    intent: "Create and qualify a new inbound enterprise lead: Marcus Vance (CTO at Acme Corp, marcus@acme.com). Evaluate BANT with $60k budget, C-Suite authority, urgent cross-platform marketing automation need, and Q1 timeline.",
  },
  {
    label: "MCP Hub: Discover & Sync HubSpot CRM",
    icon: Zap,
    intent: "Using Model Context Protocol (MCP), discover available tools on 'hubspot-crm' and sync Marcus Vance from Acme Corp into the HubSpot contact pipeline.",
  },
  {
    label: "Postiz Multi-Platform Broadcast",
    icon: Share2,
    intent: "Using Postiz, schedule a product launch post across LinkedIn, Twitter, and Instagram with Human Approval Gate enabled: 'Announcing AAS v3.0: Autonomous AI Suite with multi-agent orchestration and Tony Stark HUD.'",
  },
  {
    label: "OpenShorts 9:16 Clip",
    icon: Film,
    intent: "Using OpenShorts, create a 45-second vertical short from 'https://youtube.com/watch?v=ai-demo' highlighting key autonomous features with Hormozi animated captions.",
  },
  {
    label: "Chatwoot Inbound DMs",
    icon: MessageSquare,
    intent: "Fetch all unread customer inquiries in Chatwoot across Instagram DMs and WhatsApp and prepare response drafts.",
  },
  {
    label: "Crawl4AI Web Intelligence",
    icon: Globe,
    intent: "Using Crawl4AI, extract clean markdown content from 'https://news.ycombinator.com' and analyze trending AI agent discussions.",
  },
  {
    label: "Sync External Calendar",
    icon: Calendar,
    intent: "Synchronize all external calendar events from Google Calendar and Outlook into our database.",
  },
];

export default function AgentOrchestrator() {
  const [intentInput, setIntentInput] = useState("");
  const [isExecuting, setIsExecuting] = useState(false);
  const [result, setResult] = useState<OrchestratorResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedToolCall, setSelectedToolCall] = useState<string | null>(null);
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null);
  const [isApprovalProcessing, setIsApprovalProcessing] = useState(false);

  const handleApproveAction = async (action: ActionPreview) => {
    if (!result) return;
    setIsApprovalProcessing(true);
    setError(null);
    try {
      const res = await approvePendingAction({
        actionId: action.actionId,
        toolName: action.toolName,
        parameters: action.parameters,
        originalIntent: result.intent,
      });
      setResult(res);
      if (res.toolCalls.length > 0) {
        setSelectedToolCall(res.toolCalls[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval execution failed.");
    } finally {
      setIsApprovalProcessing(false);
    }
  };

  const handleRejectAction = async (action: ActionPreview, feedback: string) => {
    if (!result) return;
    setIsApprovalProcessing(true);
    setError(null);
    try {
      const res = await rejectPendingAction({
        actionId: action.actionId,
        toolName: action.toolName,
        originalIntent: result.intent,
        rejectionReason: feedback,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rejection handling failed.");
    } finally {
      setIsApprovalProcessing(false);
    }
  };

  const handleExecute = async (overrideIntent?: string) => {
    const directive = (overrideIntent ?? intentInput).trim();
    if (!directive || isExecuting) return;

    setIsExecuting(true);
    setError(null);
    setResult(null);
    setSelectedToolCall(null);
    setActiveAgentId("jarvis-prime");

    try {
      const res = await executeAgentIntent(directive);
      setResult(res);
      if (res.toolCalls.length > 0) {
        setSelectedToolCall(res.toolCalls[0].id);
        // Highlight active agent based on tool called
        const firstTool = res.toolCalls[0].toolName;
        const matchingAgent = AGENT_REGISTRY.find((a) => a.tools.includes(firstTool));
        if (matchingAgent) setActiveAgentId(matchingAgent.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Execution failed.");
    } finally {
      setIsExecuting(false);
    }
  };

  const handleSpeak = (text: string) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.05;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="space-y-6 pb-12 animate-fade-in select-none">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#22173e] text-white border border-white/10 p-6 shadow-xl shadow-purple-950/20">
        <div className="architecture-glow absolute inset-0 pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-2xl bg-[#482896] border border-purple-400/30 flex items-center justify-center text-white shadow-md shadow-purple-950/30">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-display font-medium text-white tracking-tight flex items-center gap-2">
                  Autonomous Multi-Agent Orchestrator
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#5b43ae] border border-purple-400/30 text-white">
                    LAYER 3
                  </span>
                </h1>
                <p className="text-xs text-purple-200/70">
                  Self-directing tool-calling swarm coordinating real PostgreSQL databases and APIs
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-white font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>10 Specialized Agents Online</span>
            </div>
            <div className="px-3 py-1.5 rounded-full bg-[#5b43ae] text-white font-medium text-[11px]">
              Gemini 2.5 Flash
            </div>
          </div>
        </div>
      </div>

      {/* Swarm Roster Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-10 gap-2.5">
        {AGENT_REGISTRY.map((agent) => {
          const Icon = iconMap[agent.avatar] || Sparkles;
          const isSelected = activeAgentId === agent.id;
          return (
            <div
              key={agent.id}
              onClick={() => setActiveAgentId(agent.id)}
              className={`group cursor-pointer rounded-xl p-3 border transition-all duration-200 flex flex-col justify-between ${
                isSelected
                  ? "bg-gradient-to-b from-cyan-500/20 to-indigo-900/40 border-cyan-400/60 shadow-lg shadow-cyan-500/20 scale-[1.02]"
                  : "bg-[#0b0e1b]/80 border-white/[0.06] hover:border-white/20 hover:bg-white/[0.02]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center bg-gradient-to-tr ${agent.accentColor} text-white shadow-md`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[9px] font-mono font-bold text-slate-400 px-1.5 py-0.5 rounded bg-white/[0.05]">
                    {agent.codeName}
                  </span>
                </div>
                <h3 className="text-xs font-bold text-white group-hover:text-cyan-300 transition-colors truncate">
                  {agent.name}
                </h3>
                <p className="text-[10px] text-slate-400 truncate mb-2">{agent.role}</p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-[9px]">
                <span className="text-slate-400 font-mono">{agent.tools.length} Tools</span>
                <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Ready
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Directive Execution Console */}
      <div className="rounded-2xl bg-[#0b0e1b]/90 border border-white/[0.08] p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-white tracking-wide uppercase">
              Natural Language Directive Console
            </h2>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            Autonomous Function-Calling Pipeline
          </span>
        </div>

        {/* Preset Chips */}
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => {
            const PIcon = p.icon;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setIntentInput(p.intent);
                  void handleExecute(p.intent);
                }}
                disabled={isExecuting}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-cyan-500/10 border border-white/[0.08] hover:border-cyan-500/30 text-xs font-medium text-slate-300 hover:text-cyan-300 transition-all disabled:opacity-50"
              >
                <PIcon className="w-3.5 h-3.5 text-cyan-400" />
                <span>{p.label}</span>
              </button>
            );
          })}
        </div>

        {/* Input Box */}
        <div className="relative flex items-center">
          <textarea
            rows={2}
            value={intentInput}
            onChange={(e) => setIntentInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleExecute();
              }
            }}
            placeholder="Instruct the Orchestrator... (e.g., 'Schedule review meeting tomorrow at 3pm and draft a social post announcing our launch')"
            className="w-full bg-[#070913] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400/60 focus:ring-1 focus:ring-cyan-400/60 transition-all resize-none pr-32 font-sans"
          />

          <div className="absolute right-3 flex items-center gap-2">
            {intentInput && (
              <button
                type="button"
                onClick={() => setIntentInput("")}
                className="p-2 text-slate-400 hover:text-white transition-colors"
                title="Clear"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleExecute()}
              disabled={!intentInput.trim() || isExecuting}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#5b43ae] hover:bg-[#4d379a] text-white font-bold text-xs shadow-md shadow-purple-950/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isExecuting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Routing...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Execute</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Execution Feedback / Error */}
      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 flex items-center gap-3 text-rose-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Human-in-the-Loop Action Approval Drawer (Phase 5) */}
      {result?.pendingAction && (
        <ActionApprovalDrawer
          action={result.pendingAction}
          onApprove={handleApproveAction}
          onReject={handleRejectAction}
          onDismiss={() => {
            if (result) {
              setResult({ ...result, pendingAction: undefined });
            }
          }}
          isProcessing={isApprovalProcessing}
        />
      )}

      {/* Live Execution Results & Telemetry */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Final Synthesis & Action Summary */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl bg-[#0b0e1b]/90 border border-cyan-500/30 p-5 shadow-xl space-y-4 relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                    Executive Briefing & Synthesis
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSpeak(result.answer)}
                    className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-300 transition-colors"
                    title="Voice Readout"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <span className="text-[10px] font-mono text-cyan-400 px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-400/20">
                    {result.durationMs}ms
                  </span>
                </div>
              </div>

              {/* Formatted Answer */}
              <div className="prose prose-invert max-w-none text-sm text-slate-200 leading-relaxed font-sans whitespace-pre-line bg-black/30 p-4 rounded-xl border border-white/[0.04]">
                {result.answer}
              </div>

              {/* Action Stats */}
              <div className="grid grid-cols-3 gap-3 pt-2 text-center">
                <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <span className="text-[10px] text-slate-400 block mb-0.5">Tool Calls</span>
                  <span className="text-lg font-black text-cyan-400">
                    {result.toolCalls.length}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <span className="text-[10px] text-slate-400 block mb-0.5">Execution Rounds</span>
                  <span className="text-lg font-black text-indigo-400">
                    {result.totalRounds}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <span className="text-[10px] text-slate-400 block mb-0.5">Swarm Latency</span>
                  <span className="text-lg font-black text-emerald-400">
                    {result.durationMs}ms
                  </span>
                </div>
              </div>
            </div>

            {/* Step-by-Step Thinking Timeline */}
            <div className="rounded-2xl bg-[#0b0e1b]/90 border border-white/[0.08] p-5 shadow-xl space-y-3">
              <div className="flex items-center gap-2 mb-2">
                <Activity className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Swarm Execution Telemetry
                </h3>
              </div>

              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {result.agentLog.map((log) => {
                  return (
                    <div
                      key={log.id}
                      className="flex items-start gap-3 p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.04] text-xs"
                    >
                      <div className="mt-0.5">
                        {log.type === "intent" && <Zap className="w-3.5 h-3.5 text-cyan-400" />}
                        {log.type === "thinking" && <Brain className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />}
                        {log.type === "tool_call" && <Cpu className="w-3.5 h-3.5 text-amber-400" />}
                        {log.type === "tool_result" && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                        {log.type === "synthesis" && <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />}
                        {log.type === "error" && <AlertCircle className="w-3.5 h-3.5 text-rose-400" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-slate-300 font-medium">{log.message}</p>
                        <span className="text-[9px] text-slate-500 font-mono">
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Tool Call Inspector */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl bg-[#0b0e1b]/90 border border-white/[0.08] p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                    Dispatched Tool Calls
                  </h3>
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  {result.toolCalls.length} Dispatched
                </span>
              </div>

              {result.toolCalls.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Direct cognitive response — no external database tools required.
                </div>
              ) : (
                <div className="space-y-2">
                  {result.toolCalls.map((tc) => {
                    const isSelected = selectedToolCall === tc.id;
                    const res = result.toolResults.find((r) => r.toolCallId === tc.id);
                    return (
                      <div
                        key={tc.id}
                        onClick={() => setSelectedToolCall(tc.id)}
                        className={`p-3 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? "bg-amber-500/10 border-amber-500/40 shadow-lg shadow-amber-500/10"
                            : "bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="font-mono text-xs font-bold text-amber-300">
                            {tc.toolName}()
                          </span>
                          <span
                            className={`text-[9px] font-semibold px-2 py-0.5 rounded-full ${
                              res?.success
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                            }`}
                          >
                            {res?.success ? `Success (${res.durationMs}ms)` : "Failed"}
                          </span>
                        </div>

                        {isSelected && (
                          <div className="mt-3 pt-3 border-t border-white/[0.06] space-y-3">
                            <div>
                              <span className="text-[10px] text-slate-400 font-mono block mb-1">
                                Input Arguments:
                              </span>
                              <pre className="p-2 rounded-lg bg-black/50 text-[10px] text-slate-300 font-mono overflow-x-auto border border-white/[0.04]">
                                {JSON.stringify(tc.args, null, 2)}
                              </pre>
                            </div>

                            {res?.data && (
                              <div>
                                <span className="text-[10px] text-slate-400 font-mono block mb-1">
                                  Database Result Payload:
                                </span>
                                <pre className="p-2 rounded-lg bg-black/50 text-[10px] text-emerald-300 font-mono overflow-x-auto border border-white/[0.04]">
                                  {JSON.stringify(res.data, null, 2)}
                                </pre>
                              </div>
                            )}

                            {res?.error && (
                              <div>
                                <span className="text-[10px] text-rose-400 font-mono block mb-1">
                                  Error:
                                </span>
                                <p className="text-xs text-rose-300 font-mono bg-rose-950/30 p-2 rounded-lg border border-rose-500/20">
                                  {res.error}
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

