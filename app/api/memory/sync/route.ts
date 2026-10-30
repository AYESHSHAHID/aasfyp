import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireRole } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";
import { parseMarkdown } from "@/lib/markdown-memory";
import { upsertMemory } from "@/lib/memory-repository";
import { query } from "@/lib/postgres";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireRole(request, "operator");
    const body = await readJson(request);
    const idempotencyKey = request.headers.get("idempotency-key")?.trim() || (body && requireText(body, "idempotencyKey"));
    if (!body || !idempotencyKey || !Array.isArray(body.files)) return jsonError("idempotencyKey and a files array are required.");
    const previous = await query<{ metadata: { imported?: number; deleted?: number } }>("select metadata from audit_events where organization_id = $1 and action = 'memory.synced' and idempotency_key = $2", [auth.organizationId, idempotencyKey]);
    if (previous.rows[0]) return NextResponse.json({ data: previous.rows[0].metadata, idempotent: true });
    const files = body.files.filter((file): file is { path: string; content: string } => Boolean(file && typeof file.path === "string" && typeof file.content === "string"));
    if (files.length !== body.files.length || files.length > 500) return jsonError("Each file requires a path and string content; at most 500 files are allowed.");
    const imported = [];
    for (const file of files) {
      const document = await upsertMemory(auth.organizationSlug, parseMarkdown(file.path, file.content));
      if (document) imported.push(document);
    }
    let deleted = 0;
    if (body.fullSync === true) {
      const paths = files.map((file) => file.path.replace(/\\/g, "/").replace(/^\.\//, ""));
      const result = await query("delete from vault_documents where organization_id = $1 and not (vault_path = any($2::text[]))", [auth.organizationId, paths]);
      deleted = result.rowCount;
    }
    await recordAudit(auth.organizationId, auth.userId, "memory.synced", "memory_sync", null, { idempotencyKey, imported: imported.length, deleted, fullSync: body.fullSync === true }, idempotencyKey);
    return NextResponse.json({ data: { imported, deleted, count: imported.length } });
  } catch (error) {
    return authErrorResponse(error);
  }
}