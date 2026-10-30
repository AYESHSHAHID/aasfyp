import type { PoolClient } from "pg";
import { query } from "@/lib/postgres";

export const OUTBOX_STATUSES = ["pending", "processing", "completed", "failed", "dead_letter"] as const;
export type OutboxStatus = (typeof OUTBOX_STATUSES)[number];

export type OutboxJobInput = {
  organizationId: string;
  topic: string;
  payload?: Record<string, unknown>;
  idempotencyKey: string;
  maxAttempts?: number;
};

export async function enqueueOutboxJob(client: PoolClient, input: OutboxJobInput) {
  const result = await client.query(
    `insert into outbox_jobs
      (organization_id, topic, payload, idempotency_key, max_attempts, retry_at)
     values ($1, $2, $3::jsonb, $4, $5, now())
     on conflict (organization_id, idempotency_key)
     do update set id = outbox_jobs.id
     returning *`,
    [input.organizationId, input.topic, JSON.stringify(input.payload ?? {}), input.idempotencyKey, input.maxAttempts ?? 5],
  );
  return result.rows[0];
}

export async function enqueueOutboxJobStandalone(input: OutboxJobInput) {
  const result = await query(
    `insert into outbox_jobs
      (organization_id, topic, payload, idempotency_key, max_attempts, retry_at)
     values ($1, $2, $3::jsonb, $4, $5, now())
     on conflict (organization_id, idempotency_key)
     do update set id = outbox_jobs.id
     returning *`,
    [input.organizationId, input.topic, JSON.stringify(input.payload ?? {}), input.idempotencyKey, input.maxAttempts ?? 5],
  );
  return result.rows[0];
}