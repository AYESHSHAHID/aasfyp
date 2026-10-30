import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireRole } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";
import { query } from "@/lib/postgres";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireRole(request, "operator");
    const body = await readJson(request);
    const command = body && requireText(body, "command");
    const idempotencyKey = request.headers.get("idempotency-key")?.trim() || (body && requireText(body, "idempotencyKey"));
    if (!command || !idempotencyKey) return jsonError("A voice command and idempotency key are required.");
    const organization = await query<{ id: string }>("select id from organizations where slug = $1 and deleted_at is null", [auth.organizationSlug]);
    const organizationId = organization.rows[0]?.id;
    if (!organizationId) return jsonError("Organization not found.", 404);
    const existing = await query("select * from automation_runs where organization_id = $1 and idempotency_key = $2", [organizationId, idempotencyKey]);
    if (existing.rows[0]) return NextResponse.json({ data: { ...existing.rows[0], organizationId: auth.organizationSlug } });
    const result = await query(
      "insert into automation_runs (organization_id, automation_name, status, input, idempotency_key) values ($1, 'voice_command', 'confirmation_required', $2::jsonb, $3) returning *",
      [organizationId, JSON.stringify({ command, intent: "unclassified", requiresConfirmation: true }), idempotencyKey],
    );
    const record = { ...result.rows[0], organizationId: auth.organizationSlug };
    await recordAudit(organizationId, auth.userId, "voice.created", "voice_run", result.rows[0].id, { idempotencyKey }, idempotencyKey);
    return NextResponse.json({ data: record }, { status: 202 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
