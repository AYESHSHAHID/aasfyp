import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireRole } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";
import { query } from "@/lib/postgres";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireRole(request, "operator");
    const result = await query(
      `select id, topic, payload, status, attempts, max_attempts, retry_at, last_error, failed_at, created_at, updated_at
       from outbox_jobs where organization_id = $1 and status in ('failed', 'dead_letter')
       order by failed_at desc nulls last, created_at desc`,
      [auth.organizationId],
    );
    return NextResponse.json({ data: result.rows });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireRole(request, "operator");
    const body = await readJson(request);
    const jobId = body && requireText(body, "jobId");
    if (!jobId) return jsonError("A jobId is required.");
    const result = await query(
      `update outbox_jobs
       set status = 'pending', attempts = 0, retry_at = now(), failed_at = null,
           last_error = null, locked_at = null, locked_by = null, updated_at = now()
       where id = $1 and organization_id = $2 and status in ('failed', 'dead_letter')
       returning id, topic, status, attempts, retry_at`,
      [jobId, auth.organizationId],
    );
    if (!result.rows[0]) return jsonError("Failed job not found.", 404);
    await recordAudit(auth.organizationId, auth.userId, "outbox.retried", "outbox_job", jobId);
    return NextResponse.json({ data: result.rows[0] });
  } catch (error) {
    return authErrorResponse(error);
  }
}