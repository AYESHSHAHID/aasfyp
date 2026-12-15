/**
 * Publish Worker — lib/workers/publish-worker.ts
 * ─────────────────────────────────────────────
 * Processes one pending social.publish outbox job.
 *
 * Flow:
 *   1. Claim one pending outbox job (FOR UPDATE SKIP LOCKED → safe concurrent workers)
 *   2. Load the social post, verify it's still "approved"
 *   3. Call the platform adapter (LinkedIn / Twitter)
 *   4. On success: mark post published, store external_post_id, complete job
 *   5. On failure: increment attempts, schedule retry or dead-letter
 *
 * Idempotency: idempotency_key UNIQUE constraint on outbox_jobs prevents
 * double-enqueue; external_post_id check prevents double-publish on retry.
 *
 * Production note: replace the polling loop in /api/workers/publish/route.ts
 * with BullMQ + Redis workers once Redis is available. The core logic here
 * stays the same.
 */

import { query } from "@/lib/postgres";
import { publishPost, type Platform } from "@/lib/social-adapters";

export type WorkerResult =
  | { processed: false; reason: string }
  | { processed: true; jobId: string; postId: string; platform: string; externalId?: string; error?: string };

const MAX_ATTEMPTS = 5;
const RETRY_DELAYS_SECONDS = [30, 120, 600, 3600, 14400]; // 30s 2m 10m 1h 4h

export async function runPublishWorker(): Promise<WorkerResult> {
  // ── 1. Claim one pending job ──────────────────────────────────────────────
  const claim = await query<{
    id: string;
    organization_id: string;
    payload: { postId: string; platform: string };
    attempts: number;
  }>(
    `UPDATE outbox_jobs
     SET status = 'processing', updated_at = now()
     WHERE id = (
       SELECT id FROM outbox_jobs
       WHERE topic = 'social.publish'
         AND status = 'pending'
         AND retry_at <= now()
       ORDER BY retry_at ASC
       LIMIT 1
       FOR UPDATE SKIP LOCKED
     )
     RETURNING id, organization_id, payload, attempts`,
    [],
  );

  if (claim.rows.length === 0) {
    return { processed: false, reason: "No pending publish jobs." };
  }

  const job = claim.rows[0];
  const { postId, platform } = job.payload;
  const orgId = job.organization_id;

  // ── 2. Load post, verify state ────────────────────────────────────────────
  const postResult = await query<{
    id: string;
    content: string;
    status: string;
    external_post_id: string | null;
    scheduled_for: string | null;
  }>(
    `SELECT id, content, status, external_post_id, scheduled_for
     FROM social_posts
     WHERE id = $1 AND organization_id = $2`,
    [postId, orgId],
  );

  if (postResult.rows.length === 0) {
    await failJob(job.id, "Post not found in database — deleted after enqueue.");
    return { processed: true, jobId: job.id, postId, platform, error: "Post not found." };
  }

  const post = postResult.rows[0];

  // Idempotency: already published (e.g. retry after partial success)
  if (post.status === "published" && post.external_post_id) {
    await completeJob(job.id);
    return {
      processed: true,
      jobId: job.id,
      postId,
      platform,
      externalId: post.external_post_id,
    };
  }

  if (post.status !== "approved") {
    await failJob(job.id, `Post status is '${post.status}' — only 'approved' posts can be published.`);
    return { processed: true, jobId: job.id, postId, platform, error: "Post not approved." };
  }

  // ── 3. Call platform adapter ──────────────────────────────────────────────
  const result = await publishPost({
    platform: platform as Platform,
    content: post.content,
    scheduledFor: post.scheduled_for,
  });

  // ── 4. Handle result ───────────────────────────────────────────────────────
  if (!result.ok) {
    const nextAttempt = job.attempts + 1;
    const errorMsg = "error" in result ? result.error : "Publishing error";
    const isMissingCredentials = "code" in result && result.code === "MISSING_CREDENTIALS";

    if (nextAttempt >= MAX_ATTEMPTS || isMissingCredentials) {
      // Dead-letter: not retryable
      await query(
        `UPDATE outbox_jobs
         SET status = 'dead_letter',
             last_error = $1,
             updated_at = now()
         WHERE id = $2`,
        [errorMsg, job.id],
      );
      await query(
        `UPDATE social_posts SET status = 'failed', failed_reason = $1, updated_at = now()
         WHERE id = $2`,
        [errorMsg, postId],
      );
      return { processed: true, jobId: job.id, postId, platform, error: errorMsg };
    }

    // Schedule retry with exponential back-off
    const delaySec = RETRY_DELAYS_SECONDS[Math.min(nextAttempt - 1, RETRY_DELAYS_SECONDS.length - 1)];
    await query(
      `UPDATE outbox_jobs
       SET status = 'pending',
           attempts = $1,
           retry_at = now() + ($2 || ' seconds')::interval,
           last_error = $3,
           updated_at = now()
       WHERE id = $4`,
      [nextAttempt, String(delaySec), errorMsg, job.id],
    );

    return { processed: true, jobId: job.id, postId, platform, error: errorMsg };
  }

  // ── Success branch ────────────────────────────────────────────────────────
  const externalId = "externalId" in result ? result.externalId : "";
  await query(
    `UPDATE social_posts
     SET status = 'published',
         external_post_id = $1,
         published_at = now(),
         updated_at = now()
     WHERE id = $2 AND organization_id = $3`,
    [externalId, postId, orgId],
  );

  await completeJob(job.id);

  return { processed: true, jobId: job.id, postId, platform, externalId };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function completeJob(jobId: string) {
  await query(
    `UPDATE outbox_jobs SET status = 'completed', updated_at = now() WHERE id = $1`,
    [jobId],
  );
}

async function failJob(jobId: string, reason: string) {
  await query(
    `UPDATE outbox_jobs
     SET status = 'dead_letter', last_error = $1, updated_at = now()
     WHERE id = $2`,
    [reason, jobId],
  );
}

