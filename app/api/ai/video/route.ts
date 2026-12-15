import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireOrganization, type AuthContext } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/api-utils";
import { generateMarketingVideo } from "@/lib/ai/veo";

const MAX_PROMPT_LENGTH = 2000;
const ALLOWED_DURATIONS = [5, 8, 10] as const;
const ALLOWED_RATIOS = ["16:9", "9:16", "1:1"] as const;

export async function POST(request: NextRequest) {
  let auth: AuthContext;
  try {
    auth = await requireOrganization(request);
  } catch (error) {
    return authErrorResponse(error);
  }

  const body = await readJson(request);
  if (!body) return jsonError("Request body is required.");

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return jsonError("A prompt describing the video is required.");
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return jsonError(`Prompt must be ${MAX_PROMPT_LENGTH} characters or fewer.`);
  }

  const rawDuration = typeof body.durationSeconds === "number" ? body.durationSeconds : 8;
  const durationSeconds = (ALLOWED_DURATIONS as readonly number[]).includes(rawDuration)
    ? (rawDuration as 5 | 8 | 10)
    : 8;

  const rawRatio = typeof body.aspectRatio === "string" ? body.aspectRatio : "16:9";
  const aspectRatio = (ALLOWED_RATIOS as readonly string[]).includes(rawRatio)
    ? (rawRatio as "16:9" | "9:16" | "1:1")
    : "16:9";

  const negativePrompt =
    typeof body.negativePrompt === "string" ? body.negativePrompt.slice(0, 500) : undefined;

  try {
    const result = await generateMarketingVideo({
      prompt,
      negativePrompt,
      durationSeconds,
      aspectRatio,
      numberOfVideos: 1,
    });

    await recordAudit(
      auth.organizationId,
      auth.userId,
      "ai.video.generated",
      "veo_generation",
      null,
      { model: result.model, durationSeconds, aspectRatio, promptLength: prompt.length },
    );

    return NextResponse.json({ data: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Video generation failed.";

    if (message.includes("API key") || message.includes("GCP_PROJECT")) {
      return jsonError(message, 503);
    }
    if (message.includes("timed out")) {
      return jsonError("Video generation timed out. Try a shorter duration.", 504);
    }
    if (message.includes("filtered")) {
      return jsonError("The prompt was filtered by safety policies. Revise and try again.", 422);
    }

    return jsonError(`Video generation error: ${message}`, 502);
  }
}
