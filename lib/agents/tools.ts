// ============================================================
//  AAS Agent System — Tool Definitions (Gemini Function Calling)
//  Each tool maps to a real DB operation or AI call
// ============================================================
import type { ToolDefinition } from "./types";

export const AGENT_TOOLS: ToolDefinition[] = [
  {
    name: "create_task",
    description:
      "Create a new task in the user's task list. Use when the user asks to add, create, or schedule a task or to-do item.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Short title for the task" },
        description: { type: "string", description: "Optional detailed description of the task" },
        priority: {
          type: "string",
          description: "Priority level of the task",
          enum: ["low", "medium", "high", "urgent"],
        },
        due_at: {
          type: "string",
          description: "ISO 8601 datetime when the task is due (optional)",
        },
      },
      required: ["title"],
    },
  },
  {
    name: "list_tasks",
    description: "Retrieve the user's current tasks. Use when asked about pending work, what's due, or task status.",
    parameters: {
      type: "object",
      properties: {
        status: {
          type: "string",
          description: "Filter tasks by status",
          enum: ["pending", "in_progress", "done", "all"],
        },
        limit: { type: "number", description: "Maximum number of tasks to return (default 10)" },
      },
      required: [],
    },
  },
  {
    name: "draft_social_post",
    description:
      "Draft a social media post for a given platform. Use when the user wants to post, share, or publish content on social media.",
    parameters: {
      type: "object",
      properties: {
        platform: {
          type: "string",
          description: "Target social media platform",
          enum: ["linkedin", "twitter", "instagram", "facebook"],
        },
        content: { type: "string", description: "The post content text" },
        topic: { type: "string", description: "Optional topic or theme for AI-generated content" },
        schedule_at: {
          type: "string",
          description: "ISO 8601 datetime to schedule the post (optional, posts immediately if not set)",
        },
      },
      required: ["platform", "content"],
    },
  },
  {
    name: "create_calendar_event",
    description:
      "Create a calendar event or meeting. Use when the user wants to schedule, book, or set up a meeting or event.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Title of the event" },
        start_at: { type: "string", description: "ISO 8601 start datetime" },
        end_at: { type: "string", description: "ISO 8601 end datetime" },
        location: { type: "string", description: "Physical or virtual meeting location (optional)" },
        description: { type: "string", description: "Event description or agenda (optional)" },
        attendees: {
          type: "array",
          description: "List of attendee email addresses (optional)",
          items: { type: "string" },
        },
      },
      required: ["title", "start_at", "end_at"],
    },
  },
  {
    name: "draft_communication",
    description:
      "Draft an email or message. Use when the user wants to write, send, or compose an email or communication.",
    parameters: {
      type: "object",
      properties: {
        to: { type: "string", description: "Recipient email address or name" },
        subject: { type: "string", description: "Email subject line" },
        body: { type: "string", description: "Email body content" },
        tone: {
          type: "string",
          description: "Tone of the message",
          enum: ["formal", "friendly", "urgent", "casual"],
        },
      },
      required: ["to", "subject", "body"],
    },
  },
  {
    name: "search_memory",
    description:
      "Search the user's memory and knowledge base. Use when the user asks about past interactions, notes, or stored information.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query string" },
        limit: { type: "number", description: "Maximum results to return (default 5)" },
      },
      required: ["query"],
    },
  },
  {
    name: "get_dashboard_summary",
    description:
      "Get a summary of the user's dashboard — tasks, events, social posts, and communications. Use when asked for a daily briefing or overview.",
    parameters: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Date to summarize in YYYY-MM-DD format (defaults to today)",
        },
      },
      required: [],
    },
  },
  {
    name: "generate_ai_content",
    description:
      "Generate AI-written content like reports, summaries, posts, or any creative text. Use when the user asks AI to write something.",
    parameters: {
      type: "object",
      properties: {
        prompt: { type: "string", description: "What to write or generate" },
        format: {
          type: "string",
          description: "Output format",
          enum: ["paragraph", "bullet_points", "email", "social_post", "report", "code"],
        },
        length: {
          type: "string",
          description: "Desired length",
          enum: ["short", "medium", "long"],
        },
      },
      required: ["prompt"],
    },
  },
  {
    name: "get_analytics",
    description:
      "Retrieve analytics and performance metrics. Use when the user asks about stats, performance, engagement, or trends.",
    parameters: {
      type: "object",
      properties: {
        metric_type: {
          type: "string",
          description: "Type of analytics to retrieve",
          enum: ["social_engagement", "task_completion", "communication_volume", "overall"],
        },
        period: {
          type: "string",
          description: "Time period for analytics",
          enum: ["today", "week", "month", "quarter"],
        },
      },
      required: ["metric_type"],
    },
  },
  {
    name: "postiz_schedule_post",
    description:
      "Schedule or draft a multi-platform social media post using the open-source Postiz gateway (supports LinkedIn, Twitter/X, Instagram, TikTok, YouTube, Threads, Facebook, Reddit). Features human approval workflow.",
    parameters: {
      type: "object",
      properties: {
        platforms: {
          type: "array",
          description: "Target platforms for the post (e.g. ['linkedin', 'twitter', 'instagram', 'youtube'])",
          items: { type: "string" },
        },
        content: { type: "string", description: "The content/copy for the post" },
        media_urls: {
          type: "array",
          description: "Optional list of image or video URLs to attach",
          items: { type: "string" },
        },
        scheduled_at: {
          type: "string",
          description: "ISO 8601 datetime to schedule (optional)",
        },
        require_approval: {
          type: "boolean",
          description: "Whether to place the post into the human approval queue before broadcasting (default: true for account safety)",
        },
      },
      required: ["platforms", "content"],
    },
  },
  {
    name: "postiz_list_channels",
    description:
      "List all connected social media accounts, profiles, and pages configured in the Postiz gateway.",
    parameters: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  {
    name: "openshorts_create_clip",
    description:
      "Convert a long-form video, podcast, or YouTube URL into vertical 9:16 Shorts/Reels with automated face-tracking, highlight extraction, and dynamic animated captions using OpenShorts.",
    parameters: {
      type: "object",
      properties: {
        video_url: { type: "string", description: "URL or local path of the source video" },
        prompt_topic: { type: "string", description: "Topic or highlight criteria to search for in the video" },
        target_duration: {
          type: "number",
          description: "Desired duration of the short in seconds (e.g. 30, 45, 60)",
        },
        caption_style: {
          type: "string",
          description: "Visual subtitle preset",
          enum: ["hormozi", "minimal", "neon_glow", "karaoke"],
        },
      },
      required: ["video_url"],
    },
  },
  {
    name: "openshorts_get_clip_status",
    description:
      "Check the rendering progress or retrieve download links for an OpenShorts video clipping job.",
    parameters: {
      type: "object",
      properties: {
        job_id: { type: "string", description: "The job ID returned when creating the clip" },
      },
      required: ["job_id"],
    },
  },
  {
    name: "sync_calendar_external",
    description:
      "Synchronize schedule bi-directionally with external Google Calendar, Outlook (Microsoft Graph), or CalDAV iCal feeds.",
    parameters: {
      type: "object",
      properties: {
        provider: {
          type: "string",
          description: "Target calendar provider",
          enum: ["google", "outlook", "all"],
        },
      },
      required: [],
    },
  },
  {
    name: "search_web_trends",
    description:
      "Search live trending topics, breaking news, viral hashtags, and market intelligence using open-source web search engines (SearXNG / DuckDuckGo).",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Topic, keyword, or hashtag to search" },
        category: {
          type: "string",
          description: "Search domain",
          enum: ["general", "tech", "social", "news"],
        },
      },
      required: ["query"],
    },
  },
  {
    name: "chatwoot_get_conversations",
    description:
      "Fetch unread customer messages, inquiries, and DMs across WhatsApp, Instagram, Facebook Messenger, and Telegram using Chatwoot unified inbox.",
    parameters: {
      type: "object",
      properties: {
        status: {
          type: "string",
          description: "Filter conversations by status",
          enum: ["open", "pending", "resolved", "all"],
        },
        limit: { type: "number", description: "Number of conversations to fetch (default: 5)" },
      },
      required: [],
    },
  },
  {
    name: "chatwoot_reply_message",
    description:
      "Draft or send an answer to a customer in Chatwoot. Automatically evaluates safety guardrails; escalates complaints or refunds to a human agent.",
    parameters: {
      type: "object",
      properties: {
        conversation_id: { type: "string", description: "Chatwoot conversation ID" },
        reply_text: { type: "string", description: "Proposed reply to the customer" },
        customer_channel: {
          type: "string",
          description: "Origin channel (e.g. instagram_dm, whatsapp, website_chat)",
        },
      },
      required: ["conversation_id", "reply_text"],
    },
  },
  {
    name: "crawl_web_markdown",
    description:
      "Extract clean, LLM-ready markdown text from a webpage, competitor site, or documentation using Crawl4AI (no API key required).",
    parameters: {
      type: "object",
      properties: {
        url: { type: "string", description: "The web URL to scrape and convert to markdown" },
        extract_depth: {
          type: "string",
          description: "Extraction detail level",
          enum: ["main_content", "full_page", "metadata_only"],
        },
      },
      required: ["url"],
    },
  },
  {
    name: "trigger_n8n_workflow",
    description:
      "Trigger an asynchronous n8n automation workflow via webhook (e.g., periodic cron syncing, database export, or multi-step alert dispatch).",
    parameters: {
      type: "object",
      properties: {
        workflow_name: { type: "string", description: "Identifier or slug of the n8n workflow" },
        payload: {
          type: "object",
          description: "JSON data payload to pass to the n8n webhook",
          properties: {},
        },
      },
      required: ["workflow_name"],
    },
  },

  // ─── analyze_post_performance ───────────────────────────────────────────────
  {
    name: "analyze_post_performance",
    description:
      "Analyzes published social post performance for the past N days. Returns top and bottom performing posts plus AI-generated writing guidance to improve future content.",
    parameters: {
      type: "object",
      properties: {
        period_days: {
          type: "number",
          description: "Number of past days to analyze (default 7, max 90)",
        },
      },
      required: [],
    },
  },

  // ─── manage_crm_lead ────────────────────────────────────────────────────────
  {
    name: "manage_crm_lead",
    description:
      "Enterprise CRM lead lifecycle manager. Creates, updates stage, adds notes, or queries prospects in the organization sales pipeline.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["create", "list", "get", "update_stage", "add_note"],
          description: "Action to perform on the lead pipeline",
        },
        lead_id: {
          type: "string",
          description: "Unique UUID identifier of the lead (for get, update_stage, add_note)",
        },
        name: {
          type: "string",
          description: "Full name of the contact / prospect",
        },
        email: {
          type: "string",
          description: "Corporate email address",
        },
        company: {
          type: "string",
          description: "Target company name",
        },
        role: {
          type: "string",
          description: "Job title / role (e.g. CTO, VP of Operations)",
        },
        stage: {
          type: "string",
          enum: ["new", "contacted", "qualified", "proposal", "negotiation", "won", "lost"],
          description: "Current stage in the sales funnel",
        },
        deal_value: {
          type: "number",
          description: "Estimated contract or deal value in USD",
        },
        notes: {
          type: "string",
          description: "Internal qualification notes or communication summary",
        },
      },
      required: ["action"],
    },
  },

  // ─── qualify_lead ───────────────────────────────────────────────────────────
  {
    name: "qualify_lead",
    description:
      "Hermes-style BANT / MEDDIC qualification engine. Evaluates Budget, Authority, Need, and Timeline to calculate an intelligent 0-100 conversion score and next best action.",
    parameters: {
      type: "object",
      properties: {
        lead_id: {
          type: "string",
          description: "Optional existing lead UUID to update directly in database",
        },
        company: {
          type: "string",
          description: "Company or account name being qualified",
        },
        budget: {
          type: "string",
          description: "Identified budget allocation (e.g. '$20k-$50k/yr', 'Enterprise unconstrained', 'Unknown')",
        },
        authority: {
          type: "string",
          description: "Decision-maker level (e.g. 'C-Suite Buyer', 'Technical Evaluator', 'Individual Contributor')",
        },
        need: {
          type: "string",
          description: "Pain point or business requirement (e.g. 'Wants automated cross-platform marketing & CRM sync')",
        },
        timeline: {
          type: "string",
          description: "Expected implementation urgency (e.g. 'Immediate / Q1', '3-6 months', 'Exploratory')",
        },
      },
      required: ["company"],
    },
  },

  // ─── mcp_discover_tools ─────────────────────────────────────────────────────
  {
    name: "mcp_discover_tools",
    description:
      "Discovers available external tools across connected Model Context Protocol (MCP) servers (HubSpot, Apollo, Salesforce, Clay, etc.).",
    parameters: {
      type: "object",
      properties: {
        server_name: {
          type: "string",
          description: "Optional filter to inspect a specific MCP server (e.g. 'hubspot-crm', 'apollo-enrichment')",
        },
      },
      required: [],
    },
  },

  // ─── mcp_call_tool ──────────────────────────────────────────────────────────
  {
    name: "mcp_call_tool",
    description:
      "Invokes a tool on a connected Model Context Protocol (MCP) server using standard JSON-RPC 2.0.",
    parameters: {
      type: "object",
      properties: {
        server_name: {
          type: "string",
          description: "Identifier of the target MCP server (e.g. 'hubspot-crm', 'apollo-enrichment', 'salesforce-crm')",
        },
        tool_name: {
          type: "string",
          description: "Name of the tool to execute on the MCP server (e.g. 'create_or_update_contact', 'enrich_company', 'create_deal')",
        },
        arguments: {
          type: "object",
          description: "JSON arguments object to pass to the tool",
          properties: {},
        },
      },
      required: ["server_name", "tool_name", "arguments"],
    },
  },
  {
    name: "list_calendar_events",
    description:
      "List upcoming calendar events. Use when the user asks what meetings, appointments, or events they have — today, this week, or any date range.",
    parameters: {
      type: "object",
      properties: {
        from_date: {
          type: "string",
          description: "ISO 8601 start date/time filter (optional, defaults to now)",
        },
        to_date: {
          type: "string",
          description: "ISO 8601 end date/time filter (optional, defaults to 7 days from now)",
        },
        limit: {
          type: "number",
          description: "Maximum number of events to return (default: 10)",
        },
      },
      required: [],
    },
  },
  {
    name: "list_social_posts",
    description:
      "List social media posts in the queue — drafts, pending approval, scheduled, or published. Use when checking what has been posted or what is pending.",
    parameters: {
      type: "object",
      properties: {
        status: {
          type: "string",
          description: "Filter by post status",
          enum: ["draft", "pending_approval", "scheduled", "published", "all"],
        },
        platform: {
          type: "string",
          description: "Filter by platform (e.g. linkedin, instagram, twitter)",
        },
        limit: {
          type: "number",
          description: "Maximum number of posts to return (default: 10)",
        },
      },
      required: [],
    },
  },
  {
    name: "publish_social_post",
    description:
      "Approve and immediately publish (or queue) an existing drafted social post. Use when the user confirms they want to go ahead and post something that was drafted.",
    parameters: {
      type: "object",
      properties: {
        post_id: {
          type: "string",
          description: "ID of the existing draft or pending post to publish",
        },
        scheduled_at: {
          type: "string",
          description: "ISO 8601 datetime to schedule the post (optional — omit for immediate)",
        },
      },
      required: ["post_id"],
    },
  },
  {
    name: "send_whatsapp_message",
    description:
      "Send a WhatsApp message via the WhatsApp Business API. Use when the user explicitly asks to send a WhatsApp message to a contact or phone number.",
    parameters: {
      type: "object",
      properties: {
        to: {
          type: "string",
          description: "Recipient phone number in E.164 format (e.g. +15550001234)",
        },
        message: {
          type: "string",
          description: "Text body of the WhatsApp message",
        },
        template_name: {
          type: "string",
          description: "Optional approved WhatsApp template name (required for new conversations)",
        },
      },
      required: ["to", "message"],
    },
  },
  {
    name: "generate_marketing_video",
    description:
      "Generate a short marketing video using Google Veo 2. Use when the user asks to create, produce, or generate a video for a campaign, product, brand, or social media post. This is a long-running operation (1–5 minutes).",
    parameters: {
      type: "object",
      properties: {
        prompt: {
          type: "string",
          description: "Detailed description of the video to generate — include visuals, mood, motion, setting, and brand tone. Example: 'A sleek product reveal of a smartphone on a dark gradient background with cinematic lighting and smooth camera zoom.'",
        },
        negative_prompt: {
          type: "string",
          description: "Elements to avoid in the video (optional). Example: 'blurry, watermark, text overlays, low quality'.",
        },
        duration_seconds: {
          type: "number",
          description: "Duration of the generated video in seconds. Must be 5, 8, or 10. Defaults to 8.",
          enum: ["5", "8", "10"],
        },
        aspect_ratio: {
          type: "string",
          description: "Aspect ratio of the video. Use 16:9 for landscape (YouTube, LinkedIn), 9:16 for portrait (Instagram Reels, TikTok), 1:1 for square (Instagram feed).",
          enum: ["16:9", "9:16", "1:1"],
        },
      },
      required: ["prompt"],
    },
  },
];

import { checkToolPermission } from "./permissions";

/** Lookup a tool definition by name */
export function findTool(name: string): ToolDefinition | undefined {
  return AGENT_TOOLS.find((t) => t.name === name);
}

/** Format tools for Gemini API request */
export function getGeminiTools() {
  return [
    {
      functionDeclarations: AGENT_TOOLS.map((tool) => ({
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
      })),
    },
  ];
}

/**
 * Dynamic Tool Pruner (Phase 2a)
 * Selects 4 to 8 most relevant tools based on user intent and RBAC role.
 * Reduces token consumption by up to 60% and prevents schema collision.
 */
export function getDynamicToolsForIntent(intent: string, role: "viewer" | "operator" | "admin" | "owner" = "admin") {
  // 1. Strict RBAC filtering first (never expose tools user cannot execute)
  const allowed = AGENT_TOOLS.filter((t) => checkToolPermission(t.name, role).allowed);

  const lower = intent.toLowerCase();
  const selectedNames = new Set<string>();

  // 2. Always-on core baseline tools
  const coreTools = ["list_tasks", "search_memory", "get_dashboard_summary"];
  coreTools.forEach((name) => selectedNames.add(name));

  // 3. Domain cluster heuristics
  const clusters: Array<{ keywords: string[]; tools: string[] }> = [
    {
      keywords: ["post", "social", "linkedin", "twitter", "draft", "publish", "content"],
      tools: ["draft_social_post", "generate_ai_content", "postiz_schedule_post", "postiz_list_channels", "analyze_post_performance"],
    },
    {
      keywords: ["crawl", "research", "web", "trend", "competitor", "url", "http"],
      tools: ["crawl_web_markdown", "search_web_trends"],
    },
    {
      keywords: ["lead", "prospect", "crm", "sales", "bant", "qualify", "mcp", "hubspot"],
      tools: ["manage_crm_lead", "qualify_lead", "mcp_discover_tools", "mcp_call_tool"],
    },
    {
      keywords: ["chatwoot", "dm", "customer", "inbox", "support", "whatsapp", "inquiry"],
      tools: ["chatwoot_get_conversations", "chatwoot_reply_message"],
    },
    {
      keywords: ["video", "clip", "shorts", "reel", "openshorts"],
      tools: ["openshorts_create_clip", "openshorts_get_clip_status"],
    },
    {
      keywords: ["task", "todo", "calendar", "event", "meeting", "workflow", "n8n", "cron", "schedule"],
      tools: ["create_task", "create_calendar_event", "list_calendar_events", "sync_calendar_external", "trigger_n8n_workflow"],
    },
    {
      keywords: ["whatsapp", "wa", "message", "text", "notify"],
      tools: ["send_whatsapp_message"],
    },
    {
      keywords: ["publish", "approve", "post now", "go live", "schedule post"],
      tools: ["publish_social_post", "list_social_posts"],
    },
  ];

  for (const cluster of clusters) {
    if (cluster.keywords.some((kw) => lower.includes(kw))) {
      cluster.tools.forEach((t) => selectedNames.add(t));
    }
  }

  // 4. Filter allowed tools matching selection (fallback to all allowed if no specific match)
  let active = allowed.filter((t) => selectedNames.has(t.name));
  if (active.length < 4) {
    active = allowed;
  }

  return [
    {
      functionDeclarations: active.map((tool) => ({
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
      })),
    },
  ];
}

