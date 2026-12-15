// ============================================================
//  AAS Agent System — Planner & Critic Verification Engine (Phase 1)
// ============================================================
import { BRAND_VOICE } from "@/lib/brand-voice";
import type { AgentPlan, CriticVerificationReport, PlanStep, RunSummary } from "./types";

/**
 * Determines whether an intent requires structured planning.
 * Simple greetings, single status lookups, or direct trivial queries skip planning to save tokens.
 */
export function isComplexIntent(intent: string): boolean {
  const lower = intent.toLowerCase().trim();
  const wordCount = lower.split(/\s+/).length;

  if (wordCount < 5 && (lower.startsWith("hi") || lower.startsWith("hello") || lower.includes("summary"))) {
    return false;
  }

  // Keywords indicating multi-step action
  const multiStepSignals = [
    "and",
    "then",
    "after",
    "both",
    "create",
    "draft",
    "qualify",
    "crawl",
    "research",
    "publish",
    "schedule",
    "workflow",
    "sync",
    "lead",
  ];

  const signalMatches = multiStepSignals.filter((s) => lower.includes(s)).length;
  return wordCount > 8 || signalMatches >= 2;
}

/**
 * Produces an initial structured plan for complex operations
 */
export function createInitialPlan(intent: string): AgentPlan {
  const lower = intent.toLowerCase();
  const steps: PlanStep[] = [];
  const successCriteria: string[] = [];

  if (lower.includes("crawl") || lower.includes("research") || lower.includes("http")) {
    steps.push({
      stepNumber: steps.length + 1,
      description: "Extract clean market intelligence from target source URL",
      toolNeeded: "crawl_web_markdown",
      status: "pending",
    });
    successCriteria.push("Valid market text extracted from target URL");
  }

  if (lower.includes("lead") || lower.includes("qualify") || lower.includes("prospect")) {
    steps.push({
      stepNumber: steps.length + 1,
      description: "Ingest prospect and execute BANT/MEDDIC qualification",
      toolNeeded: "qualify_lead",
      status: "pending",
    });
    successCriteria.push("Prospect scored with explicit BANT matrix");
  }

  if (lower.includes("post") || lower.includes("social") || lower.includes("draft") || lower.includes("linkedin")) {
    steps.push({
      stepNumber: steps.length + 1,
      description: "Draft brand-compliant social copy with engagement hook",
      toolNeeded: "draft_social_post",
      status: "pending",
    });
    successCriteria.push("Post saved to drafts with positive sentiment and no banned words");
  }

  if (lower.includes("task") || lower.includes("todo") || lower.includes("action")) {
    steps.push({
      stepNumber: steps.length + 1,
      description: "Create and prioritize actionable database tasks",
      toolNeeded: "create_task",
      status: "pending",
    });
    successCriteria.push("Task recorded in database with priority and due date");
  }

  // Default fallback if no specific keywords matched
  if (steps.length === 0) {
    steps.push({
      stepNumber: 1,
      description: "Analyze executive intent and retrieve necessary telemetry",
      status: "pending",
    });
    steps.push({
      stepNumber: 2,
      description: "Synthesize findings and execute necessary state changes",
      status: "pending",
    });
    successCriteria.push("Complete execution of user directive with verifiable output");
  }

  return {
    goal: intent.slice(0, 200),
    steps,
    successCriteria,
  };
}

/**
 * Isolated Critic Pass: Evaluates agent output against success criteria and Brand Voice
 */
export function runCriticPass(
  plan: AgentPlan | undefined,
  answer: string,
  executedToolNames: string[],
): CriticVerificationReport {
  const lower = answer.toLowerCase();
  const unmetCriteria: string[] = [];
  let score = 100;

  // 1. Check for banned words from Brand Voice
  let brandCompliance = true;
  for (const banned of BRAND_VOICE.bannedWords) {
    if (lower.includes(banned.toLowerCase())) {
      brandCompliance = false;
      score -= 20;
      unmetCriteria.push(`Violated Brand Voice: Contained banned clich\u00e9 '${banned}'.`);
    }
  }

  // 2. Check if work was claimed without tool execution (hallucination guard)
  if (lower.includes("i have created") || lower.includes("i have scheduled") || lower.includes("i drafted")) {
    if (executedToolNames.length === 0) {
      score -= 40;
      unmetCriteria.push("Premature completion: Claimed actions were performed without corresponding tool executions.");
    }
  }

  // 3. Plan success criteria check
  if (plan && plan.successCriteria.length > 0) {
    for (const criterion of plan.successCriteria) {
      // Basic heuristic: check if key nouns are present in output
      const words = criterion.toLowerCase().split(/\s+/).filter((w) => w.length > 4);
      const matches = words.filter((w) => lower.includes(w)).length;
      if (matches === 0 && words.length > 0) {
        score -= 15;
        unmetCriteria.push(`Criterion not clearly satisfied: "${criterion}"`);
      }
    }
  }

  score = Math.max(0, score);
  const verified = score >= 70 && brandCompliance;

  return {
    verified,
    score,
    brandCompliance,
    unmetCriteria,
    criticNotes: verified
      ? "Critic passed: Output satisfies quality threshold and brand compliance rules."
      : `Critic flagged revisions: ${unmetCriteria.join("; ")}`,
  };
}

/**
 * Builds the final run summary
 */
export function buildRunSummary(
  plan: AgentPlan | undefined,
  executedToolNames: string[],
  stoppedEarly: boolean,
  exhaustionReason?: "rounds" | "tokens" | "time",
): RunSummary {
  const completedSteps: string[] = [];
  const incompleteSteps: string[] = [];

  if (plan) {
    plan.steps.forEach((step) => {
      const toolRan = step.toolNeeded ? executedToolNames.includes(step.toolNeeded) : true;
      if (toolRan && !stoppedEarly) {
        completedSteps.push(`Step ${step.stepNumber}: ${step.description}`);
      } else {
        incompleteSteps.push(`Step ${step.stepNumber}: ${step.description}`);
      }
    });
  } else {
    completedSteps.push(`Executed ${executedToolNames.length} tool operation(s).`);
  }

  return {
    status: stoppedEarly || incompleteSteps.length > 0 ? "partial" : "completed",
    completedSteps,
    incompleteSteps,
    reasonsForIncomplete: stoppedEarly
      ? [`Agent execution budget reached (${exhaustionReason || "limit reached"}). Partial progress returned.`]
      : undefined,
    exhaustionType: exhaustionReason,
  };
}

