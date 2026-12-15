// ============================================================
//  AAS Agent System — Error Classifier & Recovery Engine (Phase 1)
// ============================================================

export type ToolErrorCategory =
  | "transient"
  | "bad_arguments"
  | "permission_denied"
  | "not_found"
  | "external_outage"
  | "fatal";

export interface ClassifiedError {
  category: ToolErrorCategory;
  retryable: boolean;
  message: string;
  suggestedAction: string;
}

/**
 * Classifies tool execution errors into actionable categories
 */
export function classifyToolError(error: unknown): ClassifiedError {
  const msg = error instanceof Error ? error.message : String(error);
  const lower = msg.toLowerCase();

  // 1. Permission Denied
  if (lower.includes("permission denied") || lower.includes("not permitted for role") || lower.includes("unauthorized")) {
    return {
      category: "permission_denied",
      retryable: false,
      message: msg,
      suggestedAction: "Do not retry. Explain to the user that elevated role privileges are required for this action.",
    };
  }

  // 2. Bad Arguments
  if (
    lower.includes("is required") ||
    lower.includes("invalid") ||
    lower.includes("too long") ||
    lower.includes("format") ||
    lower.includes("cannot be empty")
  ) {
    return {
      category: "bad_arguments",
      retryable: true,
      message: msg,
      suggestedAction: "Inspect the schema parameters, fix the missing or invalid arguments, and try again once.",
    };
  }

  // 3. Not Found
  if (lower.includes("not found") || lower.includes("does not exist") || lower.includes("404")) {
    return {
      category: "not_found",
      retryable: false,
      message: msg,
      suggestedAction: "Resource not found. Query listing tools to verify existing identifiers or report missing resource.",
    };
  }

  // 4. Transient / Network / Rate Limit
  if (
    lower.includes("econnreset") ||
    lower.includes("etimedout") ||
    lower.includes("timeout") ||
    lower.includes("429") ||
    lower.includes("rate limit") ||
    lower.includes("503") ||
    lower.includes("502") ||
    lower.includes("fetch failed")
  ) {
    return {
      category: "transient",
      retryable: true,
      message: msg,
      suggestedAction: "Transient network or service error. Exponential backoff retry applied.",
    };
  }

  // 5. External Outage
  if (lower.includes("unavailable") || lower.includes("service down") || lower.includes("outage")) {
    return {
      category: "external_outage",
      retryable: false,
      message: msg,
      suggestedAction: "External service is currently unreachable. Fall back to local queue or report outage cleanly.",
    };
  }

  return {
    category: "fatal",
    retryable: false,
    message: msg,
    suggestedAction: "Halt execution on this path and explain the issue to the executive user.",
  };
}

/**
 * Loop Detector to prevent infinite repeating tool calls
 */
export class ToolLoopDetector {
  private callHistory: string[] = [];

  recordCall(toolName: string, args: Record<string, unknown>): { isLooping: boolean; repeatedCount: number } {
    const key = `${toolName}:${JSON.stringify(args)}`;
    this.callHistory.push(key);

    const occurrences = this.callHistory.filter((k) => k === key).length;
    return {
      isLooping: occurrences >= 3,
      repeatedCount: occurrences,
    };
  }
}

