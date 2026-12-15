/**
 * lib/audit.ts
 * ─────────────
 * Records an immutable audit event to the audit_events table.
 * Every agent action, approval, and publish is recorded here.
 */

import { query } from "@/lib/postgres";

export type AuditEventInput = {
  organizationId: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
};

export async function recordAudit(input: AuditEventInput): Promise<void> {
  try {
    await query(
      `INSERT INTO audit_events
         (organization_id, actor_id, action, resource_type, resource_id, metadata)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
      [
        input.organizationId,
        input.actorId,
        input.action,
        input.resourceType,
        input.resourceId ?? null,
        JSON.stringify(input.metadata ?? {}),
      ],
    );
  } catch (err) {
    // Audit failures must not break the main flow
    console.error("[audit] Failed to record audit event:", err);
  }
}

