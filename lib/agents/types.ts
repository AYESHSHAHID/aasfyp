// ============================================================
//  AAS Agent System — Core Types
//  Multi-Tool Calling Agents + Orchestrator Layer
// ============================================================

export type ToolParameterType = "string" | "number" | "boolean" | "object" | "array";

export interface ToolParameterSchema {
  type: ToolParameterType;
  description: string;
  enum?: string[];
  items?: { type: ToolParameterType };
  properties?: Record<string, ToolParameterSchema>;
  required?: string[];
}

/** Gemini-compatible function declaration */
export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, ToolParameterSchema>;
    required?: string[];
  };
}

/** A single tool call requested by Gemini */
export interface ToolCall {
  id: string;
  toolName: string;
  args: Record<string, unknown>;
  startedAt: string;
}

export type ActionRiskLevel = "low" | "medium" | "high" | "critical";

export interface ActionPreviewDiff {
  before?: unknown;
  after: unknown;
}

export interface ActionPreview {
  actionId: string;
  toolName: string;
  riskLevel: ActionRiskLevel;
  title: string;
  summary: string;
  targetResource: string;
  proposedChanges: Record<string, ActionPreviewDiff>;
  isReversible: boolean;
  requiresConfirmation: boolean;
  gateReason: string;
  parameters: Record<string, unknown>;
  createdAt: string;
  expiresAt: string;
}

/** Result of executing a tool call */
export interface ToolResult {
  toolCallId: string;
  toolName: string;
  success: boolean;
  data?: unknown;
  error?: string;
  durationMs: number;
  completedAt: string;
  actionPreview?: ActionPreview;
}

/** Full log entry for the agent execution UI */
export interface AgentLogEntry {
  id: string;
  type: "intent" | "thinking" | "tool_call" | "tool_result" | "synthesis" | "error";
  message: string;
  toolCall?: ToolCall;
  toolResult?: ToolResult;
  timestamp: string;
}

export interface PlanStep {
  stepNumber: number;
  description: string;
  toolNeeded?: string;
  status: "pending" | "in_progress" | "completed" | "failed" | "skipped";
  resultSummary?: string;
}

export interface AgentPlan {
  goal: string;
  steps: PlanStep[];
  successCriteria: string[];
}

export interface CriticVerificationReport {
  verified: boolean;
  score: number; // 0 - 100
  brandCompliance: boolean;
  unmetCriteria: string[];
  criticNotes: string;
}

export interface RunSummary {
  status: "completed" | "partial" | "failed";
  completedSteps: string[];
  incompleteSteps: string[];
  reasonsForIncomplete?: string[];
  exhaustionType?: "rounds" | "tokens" | "time";
}

/** Final response from the orchestrator */
export interface OrchestratorResult {
  success: boolean;
  intent: string;
  answer: string;
  toolCalls: ToolCall[];
  toolResults: ToolResult[];
  agentLog: AgentLogEntry[];
  model: string;
  totalRounds: number;
  durationMs: number;
  error?: string;
  plan?: AgentPlan;
  criticReport?: CriticVerificationReport;
  runSummary?: RunSummary;
  tokensUsed?: { input: number; output: number; total: number };
  costEstimate?: number;
  pendingAction?: ActionPreview;
}

/** Agent context passed to tool executors */
export interface AgentContext {
  organizationId: string;
  userId: string;
  userEmail: string;
  displayName: string;
  role: "viewer" | "operator" | "admin" | "owner";
}

/** Map of tool executors */
export type ToolExecutorMap = Record<
  string,
  (args: Record<string, unknown>, ctx: AgentContext) => Promise<unknown>
>;

