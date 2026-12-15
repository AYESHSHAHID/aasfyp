import { NextRequest, NextResponse } from "next/server";
import { listMemory, upsertMemory } from "@/lib/memory-repository";
import { parseMarkdown } from "@/lib/markdown-memory";
import { authErrorResponse, requireOrganization } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
	try {
		const auth = await requireOrganization(request);
		const data = await listMemory(auth.organizationSlug, request.nextUrl.searchParams.get("q") ?? undefined);
		return NextResponse.json({ data });
	} catch (error) {
		if (error instanceof Error && "status" in error) return authErrorResponse(error);
		console.error("[memory] list error:", error);
		return jsonError("Database unavailable.", 503);
	}
}

export async function POST(request: NextRequest) {
	let organizationSlug: string;
	try {
		organizationSlug = (await requireOrganization(request)).organizationSlug;
	} catch (error) {
		return authErrorResponse(error);
	}
	const body = await readJson(request);
	const vaultPath = body && requireText(body, "vaultPath");
	const title = body && requireText(body, "title");
	const content = body && requireText(body, "body");
	if (!vaultPath || !title || !content) return jsonError("vaultPath, title, and body are required.");

	try {
		const data = await upsertMemory(organizationSlug, parseMarkdown(vaultPath, `---\ntitle: ${title}\n---\n${content}`));
		return data ? NextResponse.json({ data }, { status: 201 }) : jsonError("Organization not found.", 404);
	} catch (error) {
		console.error("[memory] upsert error:", error);
		return jsonError("Failed to save memory item.", 500);
	}
}
