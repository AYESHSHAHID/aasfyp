import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireRole } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/api-utils";
import { query } from "@/lib/postgres";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await requireRole(request, "operator");
    const body = await readJson(request);
    const idempotencyKey = request.headers.get("idempotency-key")?.trim() || (body && typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : null);
    if (body?.confirm !== true) return jsonError("Explicit confirmation is required.", 409);
    if (!idempotencyKey) return jsonError("An idempotency key is required.");
    const organization = await query<{ id: string }>("select id from organizations where slug = $1 and deleted_at is null", [auth.organizationSlug]);
    const organizationId = organization.rows[0]?.id;
    if (!organizationId) return jsonError("Organization not found.", 404);
    const existing = await query("select * from automation_runs where organization_id = $1 and id = $2", [organizationId, id]);
    if (!existing.rows[0]) return jsonError("Voice run not found.", 404);
    const result = await query(
      "update automation_runs set status = 'queued', output = jsonb_build_object('confirmed', true), updated_at = now() where organization_id = $1 and id = $2 and status = 'confirmation_required' returning *",
      [organizationId, id],
    );
    const record = result.rows[0] ?? existing.rows[0];
    await recordAudit(organizationId, auth.userId, "voice.confirmed", "voice_run", id, { idempotencyKey }, idempotencyKey);
    return NextResponse.json({ data: { ...record, organizationId: auth.organizationSlug } }, { status: 202 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
