import { NextRequest } from "next/server";
import { authErrorResponse, requireRole } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";

export async function POST(request: NextRequest) {
  try {
    await requireRole(request, "operator");
    const body = await readJson(request);
    if (!body) return jsonError("Request body must be a JSON object.");
    if (body.confirm !== true) return jsonError("Explicit confirmation is required before publishing.", 409);

    const postId = requireText(body, "postId");
    const idempotencyKey = request.headers.get("idempotency-key")?.trim() || requireText(body, "idempotencyKey");
    const scheduleFor = requireText(body, "scheduleFor");
    if (!postId || !idempotencyKey) return jsonError("postId and an idempotency key are required.");
    if (scheduleFor && (Number.isNaN(Date.parse(scheduleFor)) || Date.parse(scheduleFor) <= Date.now())) {
      return jsonError("scheduleFor must be a future date.");
    }
    return jsonError(
      "Publishing is disabled until organization-owned OAuth connections and encrypted provider tokens are configured. Your post remains a draft.",
      503,
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}
