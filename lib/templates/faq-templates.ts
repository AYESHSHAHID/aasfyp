// ============================================================
//  AAS Cost Optimization — FAQ & Template Responder
//  Resolves repetitive DMs & inquiries with 0 token spend
// ============================================================

export interface TemplateResponse {
  matched: boolean;
  category?: string;
  response?: string;
}

const TEMPLATE_RULES = [
  {
    category: "pricing_inquiry",
    keywords: ["price", "cost", "pricing", "how much", "tier", "subscription", "plan"],
    reply: "AAS offers flexible deployment tiers: Community (Self-Hosted Open Source), Professional ($49/mo), and Enterprise Suite (Custom SLA & Multi-Agent Swarms). You can review all details in Workspace Settings > Billing.",
  },
  {
    category: "demo_scheduling",
    keywords: ["demo", "walkthrough", "presentation", "see it in action"],
    reply: "You can test the full live JARVIS Voice HUD and Agent Orchestrator directly inside the Operations and Jarvis Voice tabs! For an executive walkthrough, our team is available at support@aas-suite.ai.",
  },
  {
    category: "platform_support",
    keywords: ["platforms", "support instagram", "support twitter", "supported social"],
    reply: "AAS supports 30+ broadcast platforms via the Postiz gateway, including LinkedIn, Twitter/X, Instagram, YouTube, TikTok, Threads, and Facebook with an integrated Human Approval Gate.",
  },
  {
    category: "privacy_security",
    keywords: ["security", "privacy", "soc2", "self-host", "data private"],
    reply: "AAS is designed with a private-first architecture: PostgreSQL with tenant isolation, SSRF URL filters, local Whisper & Kokoro audio engines, and Langfuse tracing. Sensitive credentials never leave your private environment.",
  },
];

/** Matches incoming DMs against static templates before invoking the LLM */
export function checkFaqTemplates(messageText: string): TemplateResponse {
  const clean = messageText.toLowerCase();

  for (const rule of TEMPLATE_RULES) {
    const hits = rule.keywords.filter((kw) => clean.includes(kw));
    if (hits.length > 0) {
      return {
        matched: true,
        category: rule.category,
        response: rule.reply,
      };
    }
  }

  return { matched: false };
}

