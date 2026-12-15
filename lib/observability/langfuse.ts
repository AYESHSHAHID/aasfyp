// ============================================================
//  Langfuse Agent Observability & Tracing Adapter
//  Open-Source (MIT) LLM Traces, Latency & Quality Evals
// ============================================================

export interface TraceSpan {
  name: string;
  type: "orchestration" | "tool_execution" | "llm_call" | "synthesis";
  input: unknown;
  output?: unknown;
  startTime: number;
  endTime?: number;
  durationMs?: number;
  status: "success" | "error";
  metadata?: Record<string, unknown>;
}

export interface AgentTrace {
  traceId: string;
  name: string;
  userId: string;
  sessionId?: string;
  tags: string[];
  input: string;
  output?: string;
  spans: TraceSpan[];
  startTime: number;
  endTime?: number;
  totalDurationMs?: number;
  model: string;
}

/** Logs an agent trace to Langfuse (if configured) or local telemetry */
export async function recordAgentTrace(trace: AgentTrace): Promise<void> {
  const host = process.env.LANGFUSE_BASE_URL || "https://cloud.langfuse.com";
  const publicKey = process.env.LANGFUSE_PUBLIC_KEY;
  const secretKey = process.env.LANGFUSE_SECRET_KEY;

  if (publicKey && secretKey) {
    try {
      const authHeader = "Basic " + Buffer.from(`${publicKey}:${secretKey}`).toString("base64");
      await fetch(`${host}/api/public/traces`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authHeader,
        },
        body: JSON.stringify({
          id: trace.traceId,
          name: trace.name,
          userId: trace.userId,
          sessionId: trace.sessionId,
          tags: trace.tags,
          input: trace.input,
          output: trace.output,
          metadata: {
            model: trace.model,
            durationMs: trace.totalDurationMs,
            spanCount: trace.spans.length,
          },
        }),
      });
    } catch (e) {
      console.warn("Langfuse trace export warning:", e);
    }
  }
}

