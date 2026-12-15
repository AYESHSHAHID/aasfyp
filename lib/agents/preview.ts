// ============================================================
//  AAS Agent System — Action Preview Generator (Phase 5)
//  Produces structured human-in-the-loop previews with diffs,
//  risk classification, and approval tokens for side-effects.
// ============================================================
import { randomUUID } from "node:crypto";
import type { ActionPreview, ActionRiskLevel, ActionPreviewDiff } from "./types";

export interface GeneratePreviewContext {
  isTainted: boolean;
  gateReason?: string;
  requiresConfirmation?: boolean;
}

/**
 * Builds a structured Action Preview and parameter diff for human review
 * before execution of side-effecting or tainted operations.
 */
export function generateActionPreview(
  toolName: string,
  args: Record<string, unknown>,
  context: GeneratePreviewContext,
): ActionPreview {
  const actionId = `act_${randomUUID().slice(0, 12)}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString(); // 15 min TTL

  let title = `Execute ${toolName}`;
  let summary = `Proposed execution of tool '${toolName}'.`;
  let targetResource = "System Workspace";
  let riskLevel: ActionRiskLevel = context.isTainted ? "high" : "low";
  let isReversible = true;
  const proposedChanges: Record<string, ActionPreviewDiff> = {};

  switch (toolName) {
    case "draft_social_post":
    case "postiz_schedule_post": {
      title = "Publish Social Media Post";
      const platform = String(args.platform || args.channel || "multi-channel");
      targetResource = `Social Channel (${platform})`;
      summary = `Publish social media copy to ${platform} external network.`;
      riskLevel = context.isTainted ? "critical" : "medium";
      isReversible = false;
      proposedChanges["platform"] = { after: platform };
      proposedChanges["content"] = { after: args.content || args.text || args.caption };
      if (args.scheduledAt) {
        proposedChanges["scheduledAt"] = { after: args.scheduledAt };
      }
      break;
    }

    case "manage_crm_lead": {
      title = "Mutate CRM Enterprise Lead";
      const leadName = String(args.name || args.email || args.leadId || "Enterprise Lead");
      targetResource = `CRM Lead (${leadName})`;
      summary = `Create or update enterprise sales prospect and conversion score.`;
      riskLevel = context.isTainted ? "high" : "medium";
      isReversible = true;
      if (args.status) proposedChanges["status"] = { after: args.status };
      if (args.score !== undefined) proposedChanges["score"] = { after: args.score };
      if (args.budget) proposedChanges["budget"] = { after: args.budget };
      if (args.notes) proposedChanges["notes"] = { after: args.notes };
      break;
    }

    case "qualify_lead": {
      title = "Lead BANT/MEDDIC Qualification";
      targetResource = `Lead ID (${args.leadId || "Inbound Transcript"})`;
      summary = "Run algorithmic BANT evaluation to calculate sales conversion probability.";
      riskLevel = "low";
      isReversible = true;
      proposedChanges["method"] = { after: "BANT / MEDDIC Scoring Algorithm" };
      break;
    }

    case "trigger_n8n_workflow": {
      title = "Dispatch External n8n Workflow";
      targetResource = `Webhook Endpoint (${args.workflowId || args.endpoint || "Default Pipeline"})`;
      summary = "Trigger external third-party webhook automation workflow.";
      riskLevel = context.isTainted ? "critical" : "high";
      isReversible = false;
      proposedChanges["workflowId"] = { after: args.workflowId };
      proposedChanges["payload"] = { after: args.payload || args.data };
      break;
    }

    case "create_task": {
      title = "Create Operational Task";
      const taskTitle = String(args.title || "New Task");
      targetResource = `Operations Board (${taskTitle})`;
      summary = `Create scheduled team task: "${taskTitle}".`;
      riskLevel = context.isTainted ? "high" : "low";
      isReversible = true;
      proposedChanges["title"] = { after: taskTitle };
      if (args.priority) proposedChanges["priority"] = { after: args.priority };
      if (args.dueDate) proposedChanges["dueDate"] = { after: args.dueDate };
      break;
    }

    case "create_calendar_event": {
      title = "Schedule Calendar Event";
      const eventTitle = String(args.title || "Meeting");
      targetResource = `Calendar (${eventTitle})`;
      summary = `Book calendar slot: "${eventTitle}".`;
      riskLevel = context.isTainted ? "high" : "low";
      isReversible = true;
      proposedChanges["title"] = { after: eventTitle };
      if (args.startTime) proposedChanges["startTime"] = { after: args.startTime };
      if (args.endTime) proposedChanges["endTime"] = { after: args.endTime };
      break;
    }

    case "chatwoot_reply_message": {
      title = "Send Customer Outbound Direct Message";
      targetResource = `Chatwoot Thread (${args.conversationId || "Customer"})`;
      summary = "Send live direct response message to external customer.";
      riskLevel = context.isTainted ? "critical" : "high";
      isReversible = false;
      proposedChanges["message"] = { after: args.message || args.content };
      break;
    }

    case "mcp_call_tool": {
      const srv = String(args.serverName || "MCP Server");
      const tool = String(args.toolName || "Tool");
      title = `Execute External MCP Tool [${srv}]`;
      targetResource = `${srv} -> ${tool}`;
      summary = `Invoke tool '${tool}' on connected Model Context Protocol server '${srv}'.`;
      riskLevel = context.isTainted ? "critical" : "high";
      isReversible = false;
      proposedChanges["arguments"] = { after: args.arguments };
      break;
    }

    default: {
      title = `Execute Tool ${toolName}`;
      targetResource = `Tool (${toolName})`;
      summary = `Execute system tool ${toolName} with provided arguments.`;
      riskLevel = context.isTainted ? "high" : "medium";
      isReversible = true;
      for (const [k, v] of Object.entries(args)) {
        if (!k.startsWith("__")) {
          proposedChanges[k] = { after: v };
        }
      }
      break;
    }
  }

  const defaultGateReason = context.isTainted
    ? "Security Gate (AAS-01): Session context contains untrusted external data. Explicit human approval is required."
    : "Executive Gate: Side-effecting operation requires human verification before dispatch.";

  return {
    actionId,
    toolName,
    riskLevel,
    title,
    summary,
    targetResource,
    proposedChanges,
    isReversible,
    requiresConfirmation: context.requiresConfirmation ?? true,
    gateReason: context.gateReason || defaultGateReason,
    parameters: args,
    createdAt: now.toISOString(),
    expiresAt,
  };
}
