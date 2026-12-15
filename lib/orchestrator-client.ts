import type { OrchestratorResult } from "./agents/types";

export interface ExecuteAgentOptions {
  context?: Record<string, unknown>;
}

export interface ApproveActionOptions {
  actionId: string;
  toolName: string;
  parameters: Record<string, unknown>;
  originalIntent: string;
}

export interface RejectActionOptions {
  actionId: string;
  toolName: string;
  originalIntent: string;
  rejectionReason: string;
}

export async function approvePendingAction(
  options: ApproveActionOptions,
): Promise<OrchestratorResult> {
  const directive = `[HUMAN_CONFIRMED: ${options.actionId}] I approve the execution of tool '${options.toolName}' with parameters: ${JSON.stringify(options.parameters)}. Continue with the original objective: ${options.originalIntent}`;
  return executeAgentIntent(directive, {
    context: {
      __human_confirmed: true,
      __confirmed_action_id: options.actionId,
    },
  });
}

export async function rejectPendingAction(
  options: RejectActionOptions,
): Promise<OrchestratorResult> {
  const directive = `[HUMAN_REJECTED: ${options.actionId}] Action '${options.toolName}' was rejected by executive review. Reason: "${options.rejectionReason}". Do not perform this action. Replan and proceed with an alternative safe approach or conclude with an executive report for: ${options.originalIntent}`;
  return executeAgentIntent(directive, {
    context: {
      __human_rejected: true,
      __rejected_action_id: options.actionId,
      __rejection_reason: options.rejectionReason,
    },
  });
}

export async function executeAgentIntent(
  intent: string,
  options?: ExecuteAgentOptions,
): Promise<OrchestratorResult> {
  const response = await fetch("/api/ai/orchestrate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      intent,
      context: options?.context,
    }),
  });

  const json = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(json?.error ?? `Agent orchestration failed (${response.status})`);
  }

  if (!json?.data) {
    throw new Error("Orchestrator returned empty response data.");
  }

  return json.data as OrchestratorResult;
}

