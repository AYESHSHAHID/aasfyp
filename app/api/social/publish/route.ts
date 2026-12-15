/**
 * POST /api/social/publish
 * ─────────────────────────
 * Enqueues an approved social post for publishing via the outbox worker.
 * Returns immediately with a jobId — does NOT call the platform adapter inline.
 *
 * Required body:
 *   { confirm: true, postId: string, idempotencyKey?: string }
 * Optional body:
 *   { scheduleFor?: string }   ISO-8601 future datetime
 *
 * Idempotency: supply the same idempotencyKey on retry and the row
 *   ON CONFLICT DO UPDATE SET id = outbox_jobs.id keeps the original job.
 */

import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";
import { query } from "@/lib/postgres";
import { enqueueOutboxJobStandalone } from "@/lib/outbox";
import { randomUUID } from "node:crypto";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireRole(request, "operator");

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return jsonError("Request body must be a JSON object.");
    }

    if (body.confirm !== true) {
      return jsonError("Explicit confirmation (confirm: true) is required before publishing.", 409);
    }

    const postId = typeof body.postId === "string" ? body.postId.trim() : null;
    if (!postId) return jsonError("postId is required.");

    // idempotencyKey from header or body, or generate one
    const idempotencyKey =
      (request.headers.get("idempotency-key")?.trim()) ||
      (typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : null) ||
      randomUUID();

    const scheduleFor = typeof body.scheduleFor === "string" ? body.scheduleFor.trim() : null;
    if (scheduleFor && (Number.isNaN(Date.parse(scheduleFor)) || Date.parse(scheduleFor) <= Date.now())) {
      return jsonError("scheduleFor must be a future ISO-8601 datetime.");
    }

    // ── Load post and verify it's approved ──────────────────────────────────
    const result = await query<{
      id: string;
      status: string;
      platform: string;
      content: string;
    }>(
      `SELECT id, status, platform, content
       FROM social_posts
       WHERE id = $1 AND organization_id = $2`,
      [postId, auth.organizationId],
    );

    if (result.rows.length === 0) {
      return jsonError("Post not found.", 404);
    }

    const post = result.rows[0];

    if (post.status !== "approved") {
      return jsonError(
        `Post status is '${post.status}'. Only approved posts can be published. Use PATCH /api/social/${postId} to approve.`,
        422,
      );
    }

    // ── Update scheduled_for if provided ────────────────────────────────────
    if (scheduleFor) {
      await query(
        `UPDATE social_posts SET scheduled_for = $1, updated_at = now() WHERE id = $2`,
        [scheduleFor, postId],
      );
    }

    // ── Enqueue outbox job ───────────────────────────────────────────────────
    const job = await enqueueOutboxJobStandalone({
      organizationId: auth.organizationId,
      topic: "social.publish",
      payload: { postId, platform: post.platform },
      idempotencyKey: `publish:${postId}:${idempotencyKey}`,
      maxAttempts: 5,
    });

    return NextResponse.json(
      {
        success: true,
        jobId: job.id as string,
        status: "queued",
        postId,
        platform: post.platform,
        message: "Post queued for publishing. Poll /api/jobs/status/" + (job.id as string) + " for progress.",
      },
      { status: 202 },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}
