/**
 * /api/social/[id]
 * GET    – fetch a single post
 * PUT    – replace content (draft only)
 * PATCH  – state machine transition (human approval flow)
 * DELETE – remove a draft or failed post
 *
 * State machine (enforced server-side):
 *   draft           → pending_approval  (operator / admin)
 *   pending_approval→ approved          (operator / admin)
 *   pending_approval→ draft             (reject — sends back to draft)
 *   approved        → scheduled         (operator / admin, sets scheduled_for)
 *   * agent can NEVER move a post to approved / published
 */

import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireOrganization, requireRole } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";
import { query } from "@/lib/postgres";
import { recordAudit } from "@/lib/audit";

// Valid state machine transitions (from → to[])
const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  draft: ["pending_approval"],
  pending_approval: ["approved", "draft"],   // draft = reject → back to draft
  approved: ["scheduled"],
};

type Params = { params: Promise<{ id: string }> };

// ─── GET ──────────────────────────────────────────────────────────────────────
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireOrganization(request);
    const { id } = await params;

    const result = await query(
      `SELECT id, platform, content, status, scheduled_for, idempotency_key,
              external_post_id, published_at, failed_reason, approved_by,
              approved_at, created_at, updated_at
       FROM social_posts
       WHERE id = $1 AND organization_id = $2`,
      [id, auth.organizationId],
    );

    if (result.rows.length === 0) {
      return jsonError("Post not found.", 404);
    }
    return NextResponse.json({ data: result.rows[0] });
  } catch (error) {
    return authErrorResponse(error);
  }
}

// ─── PATCH ────────────────────────────────────────────────────────────────────
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireRole(request, "operator");
    const { id } = await params;

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return jsonError("Request body must be a JSON object.");
    }

    const newStatus = typeof body.status === "string" ? body.status : null;
    const scheduledFor = typeof body.scheduled_for === "string" ? body.scheduled_for : null;

    if (!newStatus) return jsonError("status field is required.");

    // Load current post
    const current = await query(
      `SELECT id, status, organization_id FROM social_posts
       WHERE id = $1 AND organization_id = $2`,
      [id, auth.organizationId],
    );
    if (current.rows.length === 0) return jsonError("Post not found.", 404);

    const currentStatus: string = current.rows[0].status;
    const allowed = ALLOWED_TRANSITIONS[currentStatus] ?? [];

    if (!allowed.includes(newStatus)) {
      return jsonError(
        `Invalid transition: ${currentStatus} → ${newStatus}. Allowed: ${allowed.join(", ") || "none"}.`,
        422,
      );
    }

    // Build update
    const updateFields: string[] = ["status = $1", "updated_at = now()"];
    const updateValues: unknown[] = [newStatus];
    let idx = 2;

    if (newStatus === "approved") {
      updateFields.push(`approved_by = $${idx++}`, `approved_at = now()`);
      updateValues.push(auth.userId);
    }

    if (newStatus === "scheduled" && scheduledFor) {
      if (Number.isNaN(Date.parse(scheduledFor)) || Date.parse(scheduledFor) <= Date.now()) {
        return jsonError("scheduled_for must be a future ISO-8601 datetime.");
      }
      updateFields.push(`scheduled_for = $${idx++}`);
      updateValues.push(scheduledFor);
    }

    updateValues.push(id, auth.organizationId);
    const whereIdx = idx;

    await query(
      `UPDATE social_posts SET ${updateFields.join(", ")}
       WHERE id = $${whereIdx} AND organization_id = $${whereIdx + 1}`,
      updateValues,
    );

    await recordAudit({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      action: `social_post.${newStatus}`,
      resourceType: "social_post",
      resourceId: id,
      metadata: { previousStatus: currentStatus, newStatus },
    });

    return NextResponse.json({ success: true, id, status: newStatus });
  } catch (error) {
    return authErrorResponse(error);
  }
}

// ─── PUT ──────────────────────────────────────────────────────────────────────
export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireRole(request, "operator");
    const { id } = await params;

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return jsonError("Request body must be a JSON object.");
    }

    const content = typeof body.content === "string" ? body.content.trim() : null;
    if (!content) return jsonError("content is required.");

    // Only allow edits on draft / failed posts
    const current = await query(
      `SELECT status FROM social_posts WHERE id = $1 AND organization_id = $2`,
      [id, auth.organizationId],
    );
    if (current.rows.length === 0) return jsonError("Post not found.", 404);
    if (!["draft", "failed"].includes(current.rows[0].status)) {
      return jsonError("Only draft or failed posts can be edited.", 422);
    }

    await query(
      `UPDATE social_posts SET content = $1, updated_at = now()
       WHERE id = $2 AND organization_id = $3`,
      [content, id, auth.organizationId],
    );

    return NextResponse.json({ success: true, id });
  } catch (error) {
    return authErrorResponse(error);
  }
}

// ─── DELETE ───────────────────────────────────────────────────────────────────
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireRole(request, "operator");
    const { id } = await params;

    const current = await query(
      `SELECT status FROM social_posts WHERE id = $1 AND organization_id = $2`,
      [id, auth.organizationId],
    );
    if (current.rows.length === 0) return jsonError("Post not found.", 404);
    if (["published", "scheduled"].includes(current.rows[0].status)) {
      return jsonError("Published or scheduled posts cannot be deleted. Reject them first.", 422);
    }

    await query(
      `DELETE FROM social_posts WHERE id = $1 AND organization_id = $2`,
      [id, auth.organizationId],
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
