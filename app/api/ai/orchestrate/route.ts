import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireOrganization, type AuthContext } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";
import { orchestrate } from "@/lib/agents/orchestrator";
import type { AgentContext } from "@/lib/agents/types";
import {
  checkOrchestratorRateLimit,
  acquireExecutionSlot,
  releaseExecutionSlot,
} from "@/lib/security/rate-limit";

export async function POST(request: NextRequest) {
  let auth: AuthContext;
  try {
    auth = await requireOrganization(request);
  } catch (error) {
    return authErrorResponse(error);
  }

  // AAS-06: Check rate limits & concurrency caps per user / organization
  const rateLimit = checkOrchestratorRateLimit(auth.organizationId, auth.userId);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: rateLimit.reason ?? "Too many requests. Please slow down." },
      {
        status: 429,
        headers: rateLimit.retryAfterSec
          ? { "Retry-After": String(rateLimit.retryAfterSec) }
          : undefined,
      },
    );
  }

  const body = await readJson(request);
  const intent = body && requireText(body, "intent");
  if (!intent) return jsonError("An intent or directive is required.");
  if (intent.length > 5000) return jsonError("Intent must be 5000 characters or fewer.");

  const agentContext: AgentContext = {
    organizationId: auth.organizationId,
    userId: auth.userId,
    userEmail: auth.email,
    displayName: auth.displayName || "Executive",
    role: auth.role,
  };

  acquireExecutionSlot(auth.organizationId);
  try {
    const result = await orchestrate(intent, agentContext, {
      context: body && typeof body === "object" && "context" in body && typeof body.context === "object"
        ? (body.context as Record<string, unknown>)
        : undefined,
    });

    // Record audit event for the orchestrated operation
    try {
      await recordAudit(
        auth.organizationId,
        auth.userId,
        "agent.orchestrated",
        "orchestrator",
        null,
        {
          intent: intent.slice(0, 150),
          toolCount: result.toolCalls.length,
          toolNames: result.toolCalls.map((t) => t.toolName),
          success: result.success,
          durationMs: result.durationMs,
          rounds: result.totalRounds,
        },
      );
    } catch (auditErr) {
      console.warn("Audit logging warning in orchestrator:", auditErr);
    }

    return NextResponse.json({
      data: result,
    });
  } catch (error) {
    // AAS-09: Do not leak internal stack traces or connection details to client
    const errorId = `err_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    console.error(`[orchestrator] [${errorId}] internal error:`, error);
    return NextResponse.json(
      {
        error: "Agent orchestration failed due to an internal error.",
        errorId,
      },
      { status: 500 },
    );
  } finally {
    releaseExecutionSlot(auth.organizationId);
  }
}
