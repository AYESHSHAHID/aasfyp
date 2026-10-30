/**
 * Outbox Worker
 * ─────────────
 * Polls the outbox_jobs table and dispatches each job to its handler.
 *
 * Run with:   npm run worker:outbox
 *
 * Topics handled:
 *   social.publish   – fails closed until organization-scoped OAuth is available
 *   calendar.sync    – sync a calendar integration account
 *   analytics.flush  – aggregate stale events into analytics_snapshots
 *
 * Guarantees:
 *   - Concurrent-safe delivery via DB-level row locking (FOR UPDATE SKIP LOCKED)
 *   - Exponential backoff between retries (30s, 90s, 270s, ...)
 *   - Jobs that exceed max_attempts are moved to dead_letter status
 */

import { query, getPostgresPool } from "../lib/postgres.js";
import { syncGoogleCalendar, syncOutlookCalendar } from "../lib/calendar-sync.js";
import { getAnalyticsSummary } from "../lib/analytics-events.js";

const POLL_INTERVAL_MS = 5_000;
const BATCH_SIZE = 10;
const WORKER_ID = `worker-${process.pid}-${Date.now()}`;

type OutboxJob = {
  id: string;
  organization_id: string;
  topic: string;
  payload: Record<string, unknown>;
  attempts: number;
  max_attempts: number;
};

// ─── Job Handlers ─────────────────────────────────────────────────────────────

async function handleSocialPublish(job: OutboxJob): Promise<void> {
  throw new Error(`Social publishing is disabled until organization-scoped OAuth is configured (job ${job.id}).`);
}

async function handleCalendarSync(job: OutboxJob): Promise<void> {
  const { integrationAccountId, organizationId, provider, createdBy, credentials } = job.payload as {
    integrationAccountId: string;
    organizationId: string;
    provider: string;
    createdBy: string;
    credentials: Record<string, string>;
  };

  let result;
  if (provider === "google") {
    result = await syncGoogleCalendar(organizationId, integrationAccountId, createdBy, {
      refreshToken: credentials.refreshToken,
      calendarId: credentials.calendarId,
      syncToken: credentials.syncToken ?? null,
    });
  } else if (provider === "outlook") {
    result = await syncOutlookCalendar(organizationId, integrationAccountId, createdBy, {
      refreshToken: credentials.refreshToken,
      deltaLink: credentials.deltaLink ?? null,
    });
  } else {
    throw new Error(`Unsupported calendar provider: ${provider}`);
  }

  if (result.errors.length > 0) {
    console.warn(`[worker] calendar.sync partial errors:`, result.errors);
  }
  console.log(`[worker] calendar.sync completed — synced=${result.synced} provider=${provider}`);
}

async function handleAnalyticsFlush(job: OutboxJob): Promise<void> {
  const { organizationId } = job.payload as { organizationId: string };
  const summary = await getAnalyticsSummary(organizationId, "30d");

  await query(
    `insert into analytics_snapshots (organization_id, name, data, idempotency_key)
     values ($1, 'executive-overview', $2::jsonb, $3)
     on conflict (organization_id, idempotency_key)
     do update set data = excluded.data, updated_at = now()`,
    [organizationId, JSON.stringify(summary), `analytics-flush-${new Date().toISOString().slice(0, 10)}`],
  );

  console.log(`[worker] analytics.flush completed — org=${organizationId}`);
}

// ─── Dispatch ─────────────────────────────────────────────────────────────────

async function dispatch(job: OutboxJob): Promise<void> {
  switch (job.topic) {
    case "social.publish":    return handleSocialPublish(job);
    case "calendar.sync":     return handleCalendarSync(job);
    case "analytics.flush":   return handleAnalyticsFlush(job);
    default:
      throw new Error(`Unknown job topic: ${job.topic}`);
  }
}

// ─── Claim & Process Batch ────────────────────────────────────────────────────

async function processBatch(): Promise<number> {
  const pool = await getPostgresPool();
  const client = await pool.connect();
  let processed = 0;

  try {
    await client.query("begin");

    const claimResult = await client.query<OutboxJob>(
      `select id, organization_id, topic, payload, attempts, max_attempts
       from outbox_jobs
       where status = 'pending'
         and coalesce(retry_at, available_at) <= now()
       order by coalesce(retry_at, available_at), created_at
       limit $1
       for update skip locked`,
      [BATCH_SIZE],
    );

    const jobs = claimResult.rows;

    // Mark all as processing
    if (jobs.length > 0) {
      await client.query(
        `update outbox_jobs set status = 'processing', locked_at = now(), locked_by = $1, updated_at = now()
         where id = any($2::uuid[])`,
        [WORKER_ID, jobs.map((j) => j.id)],
      );
    }

    await client.query("commit");

    // Process each job independently
    for (const job of jobs) {
      const start = Date.now();
      try {
        await dispatch(job);
        await query(
          `update outbox_jobs set status = 'completed', processed_at = now(), updated_at = now() where id = $1`,
          [job.id],
        );
        processed++;
        console.log(`[worker] ✓ job=${job.id} topic=${job.topic} ms=${Date.now() - start}`);
      } catch (err) {
        const nextAttempt = job.attempts + 1;
        const isDead = nextAttempt >= job.max_attempts;
        // Exponential backoff: 30s, 90s, 270s…
        const backoffSecs = Math.pow(3, nextAttempt) * 10;
        await query(
          `update outbox_jobs set
             status = $1,
             attempts = $2,
             last_error = $3,
             retry_at = now() + ($4 || ' seconds')::interval,
             failed_at = case when $1 = 'dead_letter' then now() else failed_at end,
             updated_at = now()
           where id = $5`,
          [isDead ? "dead_letter" : "pending", nextAttempt, String(err), backoffSecs, job.id],
        );
        console.error(`[worker] ✗ job=${job.id} topic=${job.topic} attempt=${nextAttempt}/${job.max_attempts} err=${err}`);
      }
    }
  } catch (err) {
    await client.query("rollback").catch(() => {});
    console.error("[worker] batch transaction error:", err);
  } finally {
    client.release();
  }

  return processed;
}

// ─── Main Loop ────────────────────────────────────────────────────────────────

async function run(): Promise<void> {
  console.log(`[worker] Outbox worker starting — id=${WORKER_ID} poll=${POLL_INTERVAL_MS}ms batch=${BATCH_SIZE}`);

  // Graceful shutdown
  let running = true;
  process.on("SIGTERM", () => { console.log("[worker] SIGTERM received, shutting down."); running = false; });
  process.on("SIGINT",  () => { console.log("[worker] SIGINT received, shutting down.");  running = false; });

  while (running) {
    try {
      const count = await processBatch();
      if (count === 0) {
        await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      }
    } catch (err) {
      console.error("[worker] unexpected error in main loop:", err);
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    }
  }

  console.log("[worker] Stopped.");
  process.exit(0);
}

run().catch((err) => {
  console.error("[worker] Fatal startup error:", err);
  process.exit(1);
});