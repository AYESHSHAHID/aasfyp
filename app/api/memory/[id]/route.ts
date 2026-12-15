import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireOrganization, requireRole } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";
import { query } from "@/lib/postgres";
import { parseMarkdown } from "@/lib/markdown-memory";
import { upsertMemory } from "@/lib/memory-repository";

type Context = { params: Promise<{ id: string }> };
async function organizationUuid(slug: string) {
	const result = await query<{ id: string }>("select id from organizations where slug = $1 and deleted_at is null", [slug]);
	return result.rows[0]?.id ?? null;
}

export async function GET(request: NextRequest, { params }: Context) {
	try {
		const { id } = await params;
		const auth = await requireOrganization(request);
		const organization = await organizationUuid(auth.organizationSlug);
		const result = await query("select id, vault_path as \"vaultPath\", title, frontmatter, body, created_at as \"createdAt\", updated_at as \"updatedAt\" from vault_documents where id = $1 and organization_id = $2", [id, organization]);
		return result.rows[0] ? NextResponse.json({ data: { ...result.rows[0], organizationId: auth.organizationSlug } }) : jsonError("Memory not found.", 404);
	} catch (error) {
		return authErrorResponse(error);
	}
}

export async function PATCH(request: NextRequest, { params }: Context) {
	try {
		const { id } = await params;
		const auth = await requireRole(request, "operator");
		const body = await readJson(request);
		const idempotencyKey = request.headers.get("idempotency-key")?.trim() || (body && requireText(body, "idempotencyKey"));
		if (!body || !idempotencyKey) return jsonError("A JSON body and idempotency key are required.");
		const organization = await organizationUuid(auth.organizationSlug);
		const existing = await query<{ vaultPath: string; title: string; body: string }>("select vault_path as \"vaultPath\", title, body from vault_documents where id = $1 and organization_id = $2", [id, organization]);
		if (!existing.rows[0]) return jsonError("Memory not found.", 404);
		const result = await upsertMemory(auth.organizationSlug, parseMarkdown(existing.rows[0].vaultPath, `---\ntitle: ${requireText(body, "title") ?? existing.rows[0].title}\n---\n${requireText(body, "body") ?? existing.rows[0].body}`));
		if (!result) return jsonError("Memory not found.", 404);
		await recordAudit(organization!, auth.userId, "memory.updated", "memory", id, { idempotencyKey }, idempotencyKey);
		return NextResponse.json({ data: { ...result, organizationId: auth.organizationSlug } });
	} catch (error) {
		return authErrorResponse(error);
	}
}

export async function DELETE(request: NextRequest, { params }: Context) {
	try {
		const { id } = await params;
		const auth = await requireRole(request, "operator");
		const idempotencyKey = request.headers.get("idempotency-key")?.trim();
		if (!idempotencyKey) return jsonError("An idempotency key is required.");
		const organization = await organizationUuid(auth.organizationSlug);
		const result = await query("delete from vault_documents where id = $1 and organization_id = $2 returning id", [id, organization]);
		if (!result.rows[0]) return jsonError("Memory not found.", 404);
		await recordAudit(organization!, auth.userId, "memory.deleted", "memory", id, { idempotencyKey }, idempotencyKey);
		return NextResponse.json({ data: { id, deleted: true } });
	} catch (error) {
		return authErrorResponse(error);
	}
}
