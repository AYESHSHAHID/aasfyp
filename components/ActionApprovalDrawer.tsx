"use client";

import { useState } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Cpu,
  Layers,
  ChevronDown,
  ChevronUp,
  Loader2,
  Send,
  Lock,
  ArrowRight,
} from "lucide-react";
import type { ActionPreview, ActionRiskLevel } from "@/lib/agents/types";

interface ActionApprovalDrawerProps {
  action: ActionPreview;
  onApprove: (action: ActionPreview) => Promise<void>;
  onReject: (action: ActionPreview, feedback: string) => Promise<void>;
  onDismiss?: () => void;
  isProcessing?: boolean;
}

const riskBadges: Record<
  ActionRiskLevel,
  { label: string; bg: string; text: string; border: string; glow: string }
> = {
  critical: {
    label: "CRITICAL RISK",
    bg: "bg-rose-500/20",
    text: "text-rose-300",
    border: "border-rose-500/50",
    glow: "shadow-rose-950/40",
  },
  high: {
    label: "HIGH RISK",
    bg: "bg-orange-500/20",
    text: "text-orange-300",
    border: "border-orange-500/50",
    glow: "shadow-orange-950/40",
  },
  medium: {
    label: "MEDIUM IMPACT",
    bg: "bg-cyan-500/20",
    text: "text-cyan-300",
    border: "border-cyan-500/50",
    glow: "shadow-cyan-950/40",
  },
  low: {
    label: "LOW IMPACT",
    bg: "bg-emerald-500/20",
    text: "text-emerald-300",
    border: "border-emerald-500/50",
    glow: "shadow-emerald-950/40",
  },
};

export default function ActionApprovalDrawer({
  action,
  onApprove,
  onReject,
  onDismiss,
  isProcessing = false,
}: ActionApprovalDrawerProps) {
  const [showRawJson, setShowRawJson] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectFeedback, setRejectFeedback] = useState("");

  const risk = riskBadges[action.riskLevel] || riskBadges.medium;

  const handleConfirmReject = async () => {
    if (!rejectFeedback.trim()) return;
    await onReject(action, rejectFeedback.trim());
  };

  return (
    <div className="rounded-3xl border border-white/10 bg-[#12082d] p-6 shadow-2xl shadow-purple-950/40 space-y-5 text-white">
      {/* Top Header & Risk Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shadow-lg shadow-amber-500/20">
            <Lock className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white tracking-tight">
                {action.title}
              </h2>
              <span
                className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${risk.bg} ${risk.text} ${risk.border} shadow-sm`}
              >
                {risk.label}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Tool: <span className="text-cyan-300">{action.toolName}</span> | Action ID:{" "}
              <span className="text-slate-300">{action.actionId}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[11px] text-slate-400 font-mono">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>Expires in 15m</span>
          </div>
        </div>
      </div>

      {/* Security Gate Reason Alert */}
      <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <p className="font-semibold text-amber-200">Executive Confirmation Required</p>
          <p className="text-slate-300 leading-relaxed">{action.gateReason}</p>
        </div>
      </div>

      {/* Target Resource & Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Target Resource
          </span>
          <p className="font-mono text-cyan-300 truncate">{action.targetResource}</p>
        </div>
        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Reversibility
          </span>
          <p className="flex items-center gap-1.5">
            {action.isReversible ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300 font-medium">Reversible Action</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                <span className="text-rose-300 font-medium">Irreversible External Side-Effect</span>
              </>
            )}
          </p>
        </div>
      </div>

      {/* Proposed Changes Diff View */}
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
          Proposed Modifications & Payload
        </span>
        <div className="rounded-xl border border-white/[0.08] bg-black/40 divide-y divide-white/[0.06] overflow-hidden text-xs">
          {Object.entries(action.proposedChanges).map(([key, diff]) => (
            <div key={key} className="p-3 flex flex-col sm:flex-row sm:items-start gap-2">
              <span className="w-32 shrink-0 font-mono text-[11px] font-semibold text-amber-300/90 pt-0.5">
                {key}:
              </span>
              <div className="flex-1 font-mono text-[11px] text-slate-200 overflow-x-auto break-words bg-white/[0.02] p-2 rounded border border-white/[0.04]">
                {typeof diff.after === "object"
                  ? JSON.stringify(diff.after, null, 2)
                  : String(diff.after)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Raw Parameters Accordion */}
      <div>
        <button
          type="button"
          onClick={() => setShowRawJson(!showRawJson)}
          className="flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-white transition-colors"
        >
          {showRawJson ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{showRawJson ? "Hide Raw Execution Parameters" : "View Raw Execution Parameters"}</span>
        </button>
        {showRawJson && (
          <pre className="mt-2 p-3 rounded-xl bg-black/60 border border-white/[0.08] text-[10px] font-mono text-cyan-200 overflow-x-auto max-h-48">
            {JSON.stringify(action.parameters, null, 2)}
          </pre>
        )}
      </div>

      {/* Rejection Feedback Sub-form */}
      {isRejecting ? (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 space-y-3 animate-fade-in">
          <div className="flex items-center gap-2 text-xs font-bold text-rose-300">
            <XCircle className="w-4 h-4 text-rose-400" />
            <span>Provide Rejection Guidance for Agent Replanning</span>
          </div>
          <p className="text-[11px] text-slate-300">
            The agent will incorporate your corrective feedback and choose an alternative path.
          </p>
          <textarea
            value={rejectFeedback}
            onChange={(e) => setRejectFeedback(e.target.value)}
            placeholder="e.g., Do not update the budget to $60k; verify with the lead via email first."
            rows={3}
            className="w-full rounded-lg bg-black/50 border border-white/10 p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-400"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setIsRejecting(false)}
              className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-slate-300 hover:bg-white/[0.04]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isProcessing || !rejectFeedback.trim()}
              onClick={handleConfirmReject}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white disabled:opacity-50 transition-colors shadow-lg shadow-rose-900/30"
            >
              {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Reject & Replan</span>
            </button>
          </div>
        </div>
      ) : (
        /* Action Buttons */
        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
          {onDismiss && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={onDismiss}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-white/10 text-xs font-semibold text-slate-400 hover:text-white hover:bg-white/[0.04] transition-colors"
            >
              Dismiss
            </button>
          )}

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => setIsRejecting(true)}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-bold text-rose-300 transition-colors"
          >
            <XCircle className="w-4 h-4 text-rose-400" />
            <span>Reject with Feedback</span>
          </button>

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => onApprove(action)}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#5b43ae] hover:bg-[#4d379a] text-xs font-bold text-white shadow-xl shadow-purple-950/40 transition-all hover:scale-[1.02] disabled:opacity-50"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Executing Approved Action...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Approve & Execute</span>
                <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
