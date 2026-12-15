/**
 * Feedback Loop — lib/agents/feedback-loop.ts
 * ────────────────────────────────────────────
 * Analyzes post performance weekly and injects learnings into the
 * next batch writing prompt. This is the feedback flywheel that makes
 * the agent improve over time.
 *
 * Usage: Called by the analyze_post_performance tool and by n8n weekly cron.
 */

import { query } from "@/lib/postgres";
import { routeComplex } from "@/lib/ai/router";

export type PerformanceInsight = {
  topPosts: PostPerf[];
  bottomPosts: PostPerf[];
  summary: string;
  writingGuidance: string;
  period: string;
};

type PostPerf = {
  id: string;
  platform: string;
  content: string;
  status: string;
  publishedAt: string | null;
  likeCount: number;
  commentCount: number;
  shareCount: number;
  reachCount: number;
  score: number;
};

/** Pull performance data for the past N days and return insights. */
export async function analyzePostPerformance(
  organizationId: string,
  periodDays = 7,
): Promise<PerformanceInsight> {
  const period = `Last ${periodDays} days`;

  // ── Fetch published posts with analytics ──────────────────────────────────
  const result = await query<{
    id: string;
    platform: string;
    content: string;
    status: string;
    published_at: string | null;
    like_count: number;
    comment_count: number;
    share_count: number;
    reach_count: number;
  }>(
    `SELECT
       sp.id, sp.platform, sp.content, sp.status, sp.published_at,
       COALESCE(ae.like_count, 0)    AS like_count,
       COALESCE(ae.comment_count, 0) AS comment_count,
       COALESCE(ae.share_count, 0)   AS share_count,
       COALESCE(ae.reach_count, 0)   AS reach_count
     FROM social_posts sp
     LEFT JOIN analytics_events ae
       ON ae.resource_id = sp.id AND ae.event_type = 'post_analytics'
     WHERE sp.organization_id = $1
       AND sp.status = 'published'
       AND sp.published_at >= now() - ($2 || ' days')::interval
     ORDER BY sp.published_at DESC
     LIMIT 50`,
    [organizationId, String(periodDays)],
  );

  if (result.rows.length === 0) {
    return {
      topPosts: [],
      bottomPosts: [],
      summary: `No published posts found in the ${period}.`,
      writingGuidance: "Continue experimenting with different formats and posting times.",
      period,
    };
  }

  // ── Score posts (engagement-weighted) ────────────────────────────────────
  const scored: PostPerf[] = result.rows.map(row => ({
    id: row.id,
    platform: row.platform,
    content: row.content,
    status: row.status,
    publishedAt: row.published_at,
    likeCount: Number(row.like_count),
    commentCount: Number(row.comment_count),
    shareCount: Number(row.share_count),
    reachCount: Number(row.reach_count),
    // Engagement score: shares worth 3x, comments 2x, likes 1x
    score: Number(row.share_count) * 3 + Number(row.comment_count) * 2 + Number(row.like_count),
  }));

  scored.sort((a, b) => b.score - a.score);

  const topPosts    = scored.slice(0, 3);
  const bottomPosts = scored.slice(-3).reverse();

  // ── Ask AI to summarize patterns ─────────────────────────────────────────
  const topSnippets = topPosts.map((p, i) =>
    `TOP ${i + 1} [${p.platform}] score=${p.score}\n"${p.content.slice(0, 200)}"`
  ).join("\n\n");

  const bottomSnippets = bottomPosts.map((p, i) =>
    `BOTTOM ${i + 1} [${p.platform}] score=${p.score}\n"${p.content.slice(0, 200)}"`
  ).join("\n\n");

  const analysisPrompt = `You are a social media content strategist.
Analyze these social media posts and extract actionable writing guidance.

TOP PERFORMING POSTS (${period}):
${topSnippets}

LOW PERFORMING POSTS:
${bottomSnippets}

Respond with:
1. SUMMARY: 2 sentences about what worked
2. GUIDANCE: 3 concrete writing rules to follow in future posts

Keep it concise and specific. No generic advice.`;

  let summary = "Performance data collected.";
  let writingGuidance = "Focus on engagement-driving formats based on past performance.";

  try {
    const aiResponse = await routeComplex(analysisPrompt);
    const lines = aiResponse.split("\n").filter(Boolean);
    const summaryLine = lines.find(l => l.startsWith("1.") || l.toLowerCase().includes("summary"));
    const guidanceLine = lines.find(l => l.startsWith("2.") || l.toLowerCase().includes("guidance"));
    summary  = summaryLine?.replace(/^[12]\.\s*(SUMMARY:?\s*)?/i, "").trim() ?? aiResponse.slice(0, 300);
    writingGuidance = guidanceLine?.replace(/^[12]\.\s*(GUIDANCE:?\s*)?/i, "").trim() ?? "";
  } catch (err) {
    console.error("[feedback-loop] AI analysis failed:", err);
  }

  // ── Store insight in audit_events (non-critical) ──────────────────────────
  try {
    await query(
      `INSERT INTO audit_events (organization_id, actor_id, action, resource_type, metadata)
       VALUES ($1, 'system', 'feedback_loop.analyzed', 'social_post', $2::jsonb)`,
      [
        organizationId,
        JSON.stringify({ period, summary, writingGuidance, topCount: topPosts.length, bottomCount: bottomPosts.length }),
      ],
    );
  } catch {
    // Non-critical — don't fail the analysis if audit write fails
  }

  return { topPosts, bottomPosts, summary, writingGuidance, period };
}
