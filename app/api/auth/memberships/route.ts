import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireRole } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";
import { query } from "@/lib/postgres";

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireRole(request, "admin");
    const body = await readJson(request);
    const email = body && requireText(body, "email")?.toLowerCase();
    const role = body && requireText(body, "role");
    if (!email || !role || !["owner", "admin", "operator", "viewer"].includes(role)) return jsonError("A valid email and role are required.");
    if (role === "owner" && auth.role !== "owner") return jsonError("Only an owner can grant owner access.", 403);
    const result = await query<{ user_id: string; role: string }>(
      `update organization_memberships m
          set role_id = r.id, updated_at = now()
         from users u, roles r
        where m.user_id = u.id and m.organization_id = $1 and u.email = $2
          and r.organization_id = m.organization_id and r.name = $3 and m.deleted_at is null
        returning m.user_id, r.name as role`,
      [auth.organizationId, email, role],
    );
    if (!result.rows[0]) return jsonError("Organization member not found.", 404);
    await recordAudit(auth.organizationId, auth.userId, "membership.role_changed", "membership", result.rows[0].user_id, { role });
    return NextResponse.json({ data: result.rows[0] });
  } catch (error) {
    return authErrorResponse(error);
  }
}