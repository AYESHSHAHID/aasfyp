export interface AgentProfile {
  id: string;
  name: string;
  codeName: string;
  role: string;
  description: string;
  avatar: string;
  status: "idle" | "active" | "standby";
  capabilities: string[];
  tools: string[];
  accentColor: string;
}

export const AGENT_REGISTRY: AgentProfile[] = [
  {
    id: "jarvis-prime",
    name: "JARVIS Prime",
    codeName: "ORCH-01",
    role: "Chief Executive Orchestrator",
    description:
      "Central intelligence hub. Analyzes natural language directives, breaks them down into sub-goals, dispatches specialized agents, and synthesizes multi-tool responses.",
    avatar: "ArcReactor",
    status: "active",
    capabilities: [
      "Intent Parsing & Goal Decomposition",
      "Dynamic Agent Dispatching",
      "Multi-turn Autonomous Planning",
      "Executive Synthesis & Briefing",
    ],
    tools: ["get_dashboard_summary", "generate_ai_content"],
    accentColor: "from-cyan-500 to-blue-600",
  },
  {
    id: "task-specialist",
    name: "Task Specialist",
    codeName: "TASK-02",
    role: "Workforce & Backlog Commander",
    description:
      "Manages organizational priorities, deadlines, and execution pipelines. Organizes to-dos, updates status, and ensures deliverables stay on schedule.",
    avatar: "CheckSquare",
    status: "idle",
    capabilities: [
      "Task Creation & Priority Matrixing",
      "Automated Due-Date Estimation",
      "Backlog Status Auditing",
      "Execution Dependency Tracking",
    ],
    tools: ["create_task", "list_tasks"],
    accentColor: "from-amber-500 to-orange-600",
  },
  {
    id: "social-commander",
    name: "Social Commander",
    codeName: "SOC-03",
    role: "Postiz Omni-Channel Gateway",
    description:
      "Automates viral social campaigns, reels, threads, and scheduled broadcasts across 30+ platforms (LinkedIn, Twitter/X, Instagram, YouTube, TikTok, Threads) via open-source Postiz gateway with Human Approval Safety Gate.",
    avatar: "Share2",
    status: "idle",
    capabilities: [
      "Postiz Multi-Platform Broadcast",
      "Human Approval Safety Gate",
      "Audience-Targeted Copywriting",
      "Multi-Platform Format Adaptation",
      "Hashtag & SEO Optimization",
    ],
    tools: ["postiz_schedule_post", "postiz_list_channels", "draft_social_post"],
    accentColor: "from-fuchsia-500 to-pink-600",
  },
  {
    id: "chronos-scheduler",
    name: "Chronos Scheduler",
    codeName: "TIME-04",
    role: "Temporal Logistics & Calendar Agent",
    description:
      "Coordinates executive agendas, schedules meetings, prevents booking conflicts, and synchronizes bi-directionally with Google Calendar, Outlook, and CalDAV feeds.",
    avatar: "Calendar",
    status: "idle",
    capabilities: [
      "Conflict-Free Meeting Scheduling",
      "External Calendar Bi-directional Sync",
      "Temporal Window Optimization",
      "Location & Virtual Link Allocation",
      "Attendee Notification Dispatch",
    ],
    tools: ["create_calendar_event", "sync_calendar_external"],
    accentColor: "from-emerald-500 to-teal-600",
  },
  {
    id: "comms-officer",
    name: "Comms Officer",
    codeName: "COMM-05",
    role: "Executive Diplomat & Correspondence Agent",
    description:
      "Drafts high-stakes emails, investor updates, memos, and client responses with precise psychological tone calibration.",
    avatar: "Mail",
    status: "idle",
    capabilities: [
      "Tone Calibration (Formal, Urgent, Persuasive)",
      "Executive Memo Drafting",
      "Recipient Verification & Dispatch",
      "Communication Outbox Routing",
    ],
    tools: ["draft_communication"],
    accentColor: "from-purple-500 to-indigo-600",
  },
  {
    id: "data-sentinel",
    name: "Data Sentinel",
    codeName: "DATA-06",
    role: "Telemetry & Performance Analyst",
    description:
      "Gathers real-time telemetry from databases, social engagement tickers, and live web trend search (SearXNG / DuckDuckGo) to provide deep intelligence.",
    avatar: "BarChart3",
    status: "idle",
    capabilities: [
      "Database Metric Aggregation",
      "Live Web Trends & OSINT Search",
      "Engagement Velocity Tracking",
      "Productivity KPIs & Trends",
      "Diagnostic Outlier Detection",
    ],
    tools: ["get_analytics", "search_web_trends"],
    accentColor: "from-blue-500 to-cyan-500",
  },
  {
    id: "cortex-memory",
    name: "Cortex Memory",
    codeName: "MEM-07",
    role: "Contextual Knowledge & Semantic Store",
    description:
      "Indexes institutional memory, organizational guidelines, and historical facts to ground agent responses in ground truth.",
    avatar: "Brain",
    status: "idle",
    capabilities: [
      "Semantic Search & Fact Retrieval",
      "Organizational Rule Grounding",
      "Historical Context Association",
      "Long-Term Memory Persistence",
    ],
    tools: ["search_memory"],
    accentColor: "from-violet-500 to-purple-600",
  },
  {
    id: "media-studio",
    name: "Media Studio",
    codeName: "MEDIA-08",
    role: "OpenShorts Video Clipping Specialist",
    description:
      "Transforms long-form webinars, podcasts, and video URLs into high-converting 9:16 vertical shorts with automated face tracking, highlight detection, and animated captions using OpenShorts.",
    avatar: "Film",
    status: "idle",
    capabilities: [
      "OpenShorts Video Highlight Detection",
      "9:16 Vertical Video Reframing",
      "Active Speaker Face Tracking",
      "Dynamic Hormozi-Style Animated Subtitles",
    ],
    tools: ["openshorts_create_clip", "openshorts_get_clip_status"],
    accentColor: "from-rose-500 to-amber-600",
  },
  {
    id: "customer-concierge",
    name: "Customer Concierge",
    codeName: "INBOX-09",
    role: "Chatwoot Omni-Inbox Specialist",
    description:
      "Manages customer DMs and inquiries across Instagram, WhatsApp, and Telegram using Chatwoot. Enforces sensitive complaint guardrails and routes refunds to humans.",
    avatar: "MessageSquare",
    status: "idle",
    capabilities: [
      "Chatwoot Multi-Channel Inbox Aggregation",
      "AI-Drafted Response Generation",
      "Automated Complaint & Refund Routing",
      "Safety Escalation Guardrails",
    ],
    tools: ["chatwoot_get_conversations", "chatwoot_reply_message"],
    accentColor: "from-teal-500 to-emerald-600",
  },
  {
    id: "research-sentinel",
    name: "Research Sentinel",
    codeName: "CRAWL-10",
    role: "Crawl4AI & n8n Intelligence Specialist",
    description:
      "Harvests clean markdown from competitor pages, news, and technical sites using Crawl4AI. Dispatches visual workflow triggers to n8n.",
    avatar: "Globe",
    status: "idle",
    capabilities: [
      "Crawl4AI Clean Markdown Extraction",
      "Competitor Pricing & Offer Parsing",
      "Live OSINT Trend Correlation",
      "n8n Visual Automation Dispatches",
    ],
    tools: ["crawl_web_markdown", "search_web_trends", "trigger_n8n_workflow"],
    accentColor: "from-cyan-500 to-sky-600",
  },
  {
    id: "hermes-lead-commander",
    name: "Hermes Lead Commander",
    codeName: "LEAD-11",
    role: "General Lead Orchestrator & MCP Hub",
    description:
      "Engineered after Nous Hermes function-calling agent patterns. Ingests, qualifies (BANT/MEDDIC), and scores leads, manages sales pipelines, and connects dynamically to external Model Context Protocol (MCP) servers (HubSpot, Salesforce, Clay, Apollo) for automated multi-step deal routing.",
    avatar: "Target",
    status: "active",
    capabilities: [
      "Hermes Multi-step Dynamic Tool Planning",
      "Lead Qualification & Scoring (BANT / MEDDIC)",
      "Dynamic MCP Server Connection & Tool Discovery",
      "CRM Lead Pipeline Ingestion & State Tracking",
      "Autonomous Multi-Touch Email & WhatsApp Outreach",
      "Meeting Booking & Deal Routing",
    ],
    tools: [
      "manage_crm_lead",
      "qualify_lead",
      "mcp_discover_tools",
      "mcp_call_tool",
      "draft_communication",
      "create_calendar_event",
    ],
    accentColor: "from-amber-400 to-rose-600",
  },
];

