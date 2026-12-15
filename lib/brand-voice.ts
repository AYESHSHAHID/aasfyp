// ============================================================
//  AAS Brand Voice, Ground Truth & Safety Guardrails
// ============================================================

export interface BrandFact {
  topic: string;
  statement: string;
}

export const BRAND_VOICE = {
  name: "Autonomous AI Suite (AAS)",
  tone: "suave, executive, authoritative, sharp, direct, visionary",
  targetAudience: "Founders, C-Suite Executives, Product Leaders, Tech Innovators",

  // Verified factual statements the agent may rely upon (stops hallucinations)
  verifiedFacts: [
    {
      topic: "Core Architecture",
      statement: "AAS is an autonomous executive suite featuring an 8-agent swarm with real PostgreSQL persistence and Gemini 2.5 Flash reasoning.",
    },
    {
      topic: "Social & Video Stack",
      statement: "AAS integrates open-source Postiz for multi-platform broadcasting and OpenShorts for vertical 9:16 video highlight extraction.",
    },
    {
      topic: "Voice Synthesis",
      statement: "AAS leverages Kokoro-82M (Apache 2.0) for natural English voiceovers and Piper for multilingual Urdu speech.",
    },
    {
      topic: "Customer Inbox",
      statement: "Customer inquiries across WhatsApp, Instagram DMs, and Telegram are routed through Chatwoot with human escalation.",
    },
    {
      topic: "Observability",
      statement: "Every agent thought, tool dispatch, and LLM call is traced and evaluated via Langfuse telemetry.",
    },
  ],

  // Banned cliché phrases that weaken executive perception
  bannedWords: [
    "game-changer",
    "revolutionary",
    "delve into",
    "in today's fast-paced digital world",
    "unlock your potential",
    "synergize",
    "paradigm shift",
    "magic bullet",
    "miracle solution",
  ],

  // Hard limits for safety
  limits: {
    maxDailyPostsPerPlatform: 5,
    maxPostLength: 2800,
    minPostLength: 20,
  },

  // Sensitive triggers that MUST be escalated to a human operator
  sensitiveEscalationKeywords: [
    "refund",
    "chargeback",
    "scam",
    "fraud",
    "broken",
    "lawsuit",
    "legal action",
    "cancel my subscription",
    "angry",
    "harassment",
    "money back",
    "faulty product",
  ],
};

/** Checks if a message contains sensitive issues requiring human intervention */
export function requiresHumanEscalation(text: string): { escalate: boolean; reason?: string } {
  const lower = text.toLowerCase();
  for (const keyword of BRAND_VOICE.sensitiveEscalationKeywords) {
    if (lower.includes(keyword)) {
      return {
        escalate: true,
        reason: `Triggered sensitive keyword: '${keyword}'. Automated reply suppressed. Escalated to human operator.`,
      };
    }
  }
  return { escalate: false };
}

/** Injects brand voice rules into system prompts */
export function getBrandVoicePromptSnippet(): string {
  const factsList = BRAND_VOICE.verifiedFacts.map((f) => `- ${f.topic}: ${f.statement}`).join("\n");
  const banned = BRAND_VOICE.bannedWords.join(", ");

  return `
BRAND VOICE & TRUTH RULES:
1. Tone: ${BRAND_VOICE.tone}
2. Target: ${BRAND_VOICE.targetAudience}
3. GROUND TRUTH FACTS (DO NOT INVENT PRICING OR PRODUCT SPECS):
${factsList}
4. BANNED PHRASES: Never use clichés such as [${banned}].
5. SAFETY: If responding to customer inquiries regarding refunds, cancellations, complaints, or legal claims, DO NOT promise a solution. Mark for human review.
`;
}

