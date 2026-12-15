/**
 * GET /api/jobs/status/[jobId]
 * ─────────────────────────────
 * Polling endpoint: returns current status of an outbox job.
 * UI polls this every 2s until status is 'completed' | 'dead_letter' | 'failed'.
 */

import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireOrganization } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";
import { query } from "@/lib/postgres";

type Params = { params: Promise<{ jobId: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireOrganization(request);
    const { jobId } = await params;

    const result = await query<{
      id: string;
      topic: string;
      status: string;
      attempts: number;
      max_attempts: number;
      last_error: string | null;
      payload: Record<string, unknown>;
      retry_at: string | null;
      updated_at: string;
      created_at: string;
    }>(
      `SELECT id, topic, status, attempts, max_attempts, last_error,
              payload, retry_at, updated_at, created_at
       FROM outbox_jobs
       WHERE id = $1 AND organization_id = $2`,
      [jobId, auth.organizationId],
    );

    if (result.rows.length === 0) {
      return jsonError("Job not found.", 404);
    }

    const job = result.rows[0];

    // If published, also fetch the resulting post for the external link
    let postData: { status: string; external_post_id: string | null; published_at: string | null } | null = null;
    if (job.topic === "social.publish" && job.payload?.postId) {
      const postResult = await query<{
        status: string;
        external_post_id: string | null;
        published_at: string | null;
      }>(
        `SELECT status, external_post_id, published_at
         FROM social_posts WHERE id = $1 AND organization_id = $2`,
        [job.payload.postId as string, auth.organizationId],
      );
      if (postResult.rows.length > 0) postData = postResult.rows[0];
    }

    const done = ["completed", "dead_letter"].includes(job.status);

    return NextResponse.json({
      jobId: job.id,
      topic: job.topic,
      status: job.status,
      done,
      attempts: job.attempts,
      maxAttempts: job.max_attempts,
      error: job.last_error,
      retryAt: job.retry_at,
      updatedAt: job.updated_at,
      createdAt: job.created_at,
      post: postData,
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}

