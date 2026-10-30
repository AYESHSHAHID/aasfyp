import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireRole } from "@/lib/auth";
import { parseMarkdown } from "@/lib/markdown-memory";
import { upsertMemory } from "@/lib/memory-repository";
import { jsonError } from "@/lib/api-utils";
import { query } from "@/lib/postgres";
import AdmZip from "adm-zip";

export const dynamic = "force-dynamic";

const MAX_FILES = 500;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_ZIP_BYTES = 25 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const auth = await requireRole(request, "operator");
    const idempotencyKey = request.headers.get("idempotency-key")?.trim();
    if (!idempotencyKey) return jsonError("An idempotency key is required.");
    const previous = await query<{ metadata: { imported?: number; failed?: number } }>("select metadata from audit_events where organization_id = $1 and action = 'memory.imported' and idempotency_key = $2", [auth.organizationId, idempotencyKey]);
    if (previous.rows[0]) return NextResponse.json({ data: previous.rows[0].metadata, idempotent: true });
    const form = await request.formData();
    const uploadedFiles = form.getAll("files").filter((value): value is File => value instanceof File);
    const zip = form.get("zip");
    if (!uploadedFiles.length && !(zip instanceof File)) return jsonError("Markdown files or a ZIP vault are required.");
    if (uploadedFiles.length > MAX_FILES) return jsonError(`At most ${MAX_FILES} Markdown files are allowed.`);
    const rawPaths = form.get("paths");
    let paths: string[] = [];
    if (typeof rawPaths === "string") {
      try { paths = JSON.parse(rawPaths); } catch { return jsonError("paths must be valid JSON."); }
    }
    const files: { path: string; content: string; size: number }[] = [];
    if (zip instanceof File) {
      if (zip.size > MAX_ZIP_BYTES) return jsonError("ZIP vaults are limited to 25 MB.");
      let archive: AdmZip;
      try { archive = new AdmZip(Buffer.from(await zip.arrayBuffer())); } catch { return jsonError("The ZIP vault could not be read."); }
      const entries = archive.getEntries().filter((entry) => !entry.isDirectory);
      if (entries.length > MAX_FILES) return jsonError(`ZIP vaults may contain at most ${MAX_FILES} files.`);
      for (const entry of entries) {
        if (!entry.entryName.toLowerCase().endsWith(".md")) continue;
        const content = entry.getData();
        files.push({ path: entry.entryName, content: content.toString("utf8"), size: content.byteLength });
      }
    }
    for (let index = 0; index < uploadedFiles.length; index += 1) {
      const file = uploadedFiles[index];
      files.push({ path: paths[index] || file.name, content: await file.text(), size: file.size });
    }
    if (!files.length || files.length > MAX_FILES) return jsonError(`Between 1 and ${MAX_FILES} Markdown files are required.`);
    const imported = [];
    const failures = [];
    for (const file of files) {
      const vaultPath = file.path;
      if (file.size > MAX_FILE_BYTES) {
        failures.push({ path: vaultPath, error: "File exceeds the 2 MB limit." });
        continue;
      }
      try {
        const document = await upsertMemory(auth.organizationSlug, parseMarkdown(vaultPath, file.content));
        if (document) imported.push(document);
      } catch (error) {
        failures.push({ path: vaultPath, error: error instanceof Error ? error.message : "Import failed." });
      }
    }
    await recordAudit(auth.organizationId, auth.userId, "memory.imported", "memory_import", null, {
      idempotencyKey, source: "markdown-upload", imported: imported.length, failed: failures.length,
    }, idempotencyKey);
    return NextResponse.json({ data: { imported, failures, count: imported.length } }, { status: failures.length && !imported.length ? 400 : 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}