/**
 * Analytics Event Ingestion
 * ─────────────────────────
 * trackEvent()       – fire-and-forget event write from any API route.
 * getAnalyticsSummary() – aggregate KPIs used by AnalyticsDashboard.tsx.
 *
 * Events are stored in the `analytics_events` table (migration 007).
 * The schema is intentionally wide/schemaless (properties jsonb) so any
 * domain event can be recorded without a schema change.
 */

import { query } from "@/lib/postgres";

// ─── Types ────────────────────────────────────────────────────────────────────

export type AnalyticsEventName =
  // Tasks
  | "task.created" | "task.completed" | "task.delegated"
  // Mail / communications
  | "mail.received" | "mail.replied" | "mail.ai_drafted"
  // Social
  | "social.published" | "social.scheduled" | "social.draft_created"
  // Calendar
  | "calendar.synced" | "calendar.event_created"
  // Voice
  | "voice.command" | "voice.action_confirmed" | "voice.tts_played"
  // Memory
  | "memory.rule_created" | "memory.rule_triggered"
  // Generic
  | "page.viewed" | "ai.suggestion_accepted" | "ai.suggestion_dismissed";

export type AnalyticsEventInput = {
  organizationId: string;
  actorId?: string | null;
  event: AnalyticsEventName | string;
  resourceType?: string | null;
  resourceId?: string | null;
  properties?: Record<string, unknown>;
};

export type KpiSummary = {
  period: "7d" | "30d";
  tasksCreated: number;
  tasksCompleted: number;
  automationRate: number; // 0-100%
  mailReceived: number;
  mailReplied: number;
  socialPublished: number;
  voiceCommands: number;
  aiSuggestionsAccepted: number;
  calendarSyncs: number;
  timeSavedMinutes: number; // estimated
  dailyActivity: { date: string; events: number }[];
};

// ─── Write ────────────────────────────────────────────────────────────────────

/**
 * Fire-and-forget — catches and logs errors to avoid disrupting the
 * primary request. Safe to call without await in API routes.
 */
export async function trackEvent(input: AnalyticsEventInput): Promise<void> {
  try {
    await query(
      `insert into analytics_events
         (organization_id, actor_id, event, resource_type, resource_id, properties)
       values ($1, $2, $3, $4, $5, $6::jsonb)`,
      [
        input.organizationId,
        input.actorId ?? null,
        input.event,
        input.resourceType ?? null,
        input.resourceId ?? null,
        JSON.stringify(input.properties ?? {}),
      ],
    );
  } catch (err) {
    // Non-fatal: analytics must never break the main request
    console.warn("[analytics] trackEvent error:", err);
  }
}

// ─── Read / Aggregate ─────────────────────────────────────────────────────────

export async function getAnalyticsSummary(organizationId: string, period: "7d" | "30d" = "30d"): Promise<KpiSummary> {
  const days = period === "7d" ? 7 : 30;

  const [countsResult, dailyResult] = await Promise.all([
    // Aggregate event counts by name
    query<{ event: string; count: string }>(
      `select event, count(*)::int as count
       from analytics_events
       where organization_id = $1
         and occurred_at >= now() - ($2 || ' days')::interval
       group by event`,
      [organizationId, days],
    ),
    // Daily event totals for sparkline chart
    query<{ date: string; events: string }>(
      `select date_trunc('day', occurred_at)::date::text as date,
              count(*)::int as events
       from analytics_events
       where organization_id = $1
         and occurred_at >= now() - ($2 || ' days')::interval
       group by 1
       order by 1`,
      [organizationId, days],
    ),
  ]);

  const counts: Record<string, number> = {};
  for (const row of countsResult.rows) {
    counts[row.event] = Number(row.count);
  }

  const get = (...names: string[]) => names.reduce((s, n) => s + (counts[n] ?? 0), 0);

  const tasksCreated = get("task.created");
  const tasksCompleted = get("task.completed");
  const tasksAuto = get("task.delegated");
  const automationRate = tasksCreated > 0 ? Math.round((tasksAuto / tasksCreated) * 100) : 0;

  // Rough estimate: 3 min saved per auto-delegated task, 2 min per AI mail draft
  const timeSavedMinutes = tasksAuto * 3 + get("mail.ai_drafted") * 2 + get("voice.action_confirmed") * 5;

  return {
    period,
    tasksCreated,
    tasksCompleted,
    automationRate,
    mailReceived: get("mail.received"),
    mailReplied: get("mail.replied"),
    socialPublished: get("social.published"),
    voiceCommands: get("voice.command"),
    aiSuggestionsAccepted: get("ai.suggestion_accepted"),
    calendarSyncs: get("calendar.synced"),
    timeSavedMinutes,
    dailyActivity: dailyResult.rows.map((r) => ({ date: r.date, events: Number(r.events) })),
  };
}

// ─── Batch ingest (from frontend beacon) ─────────────────────────────────────

export type BatchEventInput = {
  events: Omit<AnalyticsEventInput, "organizationId">[];
  organizationId: string;
};

export async function batchTrackEvents(input: BatchEventInput): Promise<{ ingested: number; errors: number }> {
  let ingested = 0;
  let errors = 0;
  for (const ev of input.events) {
    try {
      await trackEvent({ ...ev, organizationId: input.organizationId });
      ingested++;
    } catch {
      errors++;
    }
  }
  return { ingested, errors };
}
