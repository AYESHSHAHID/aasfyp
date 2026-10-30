import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireOrganization } from "@/lib/auth";
import { query } from "@/lib/postgres";
import { jsonError } from "@/lib/api-utils";
import AdmZip from "adm-zip";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireOrganization(request);
    const path = request.nextUrl.searchParams.get("path");
    const result = await query(
      `select vault_path as "vaultPath", title, frontmatter, body
         from vault_documents where organization_id = $1 and ($2::text is null or vault_path = $2) order by vault_path`,
      [auth.organizationId, path],
    );
    if (path && !result.rows[0]) return jsonError("Memory not found.", 404);
    if (path) {
      const note = result.rows[0];
      const frontmatter = Object.entries(note.frontmatter ?? {}).map(([key, value]) => `${key}: ${Array.isArray(value) ? `[${value.join(", ")}]` : String(value)}`).join("\n");
      await recordAudit(auth.organizationId, auth.userId, "memory.exported", "memory_export", path, { count: 1, format: "markdown" });
      return new NextResponse(`---\n${frontmatter}\n---\n\n${note.body}\n`, { headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="${note.vaultPath.split("/").pop()}"` } });
    }
    const archive = new AdmZip();
    for (const note of result.rows) {
      const frontmatter = Object.entries(note.frontmatter ?? {}).map(([key, value]) => `${key}: ${Array.isArray(value) ? `[${value.join(", ")}]` : String(value)}`).join("\n");
      archive.addFile(note.vaultPath, Buffer.from(`---\n${frontmatter}\n---\n\n${note.body}\n`, "utf8"));
    }
    await recordAudit(auth.organizationId, auth.userId, "memory.exported", "memory_export", null, { count: result.rowCount, format: "markdown-zip" });
    return new NextResponse(new Uint8Array(archive.toBuffer()), { headers: { "Content-Type": "application/zip", "Content-Disposition": "attachment; filename=aas-memory-vault.zip" } });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const idempotencyKey = request.headers.get("idempotency-key")?.trim();
  if (!idempotencyKey) return jsonError("An idempotency key is required.");
  return GET(request);
}