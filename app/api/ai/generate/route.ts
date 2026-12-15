import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireOrganization, type AuthContext } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";
import { readUserConfig } from "@/lib/user-config";

export async function POST(request: NextRequest) {
  let auth: AuthContext;
  try {
    auth = await requireOrganization(request);
  } catch (error) {
    return authErrorResponse(error);
  }

  const body = await readJson(request);
  const prompt = body && requireText(body, "prompt");
  if (!prompt) return jsonError("A prompt is required.");
  if (prompt.length > 8000) return jsonError("Prompt must be 8000 characters or fewer.");

  // Resolution order: user.config.json → process.env → hard default
  const userCfg = await readUserConfig();
  const apiKey =
    userCfg.gemini?.apiKey ||
    userCfg.ai?.apiKey ||
    process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return jsonError(
      "Gemini API key is not configured. Add it to user.config.json under \"gemini.apiKey\" or set GEMINI_API_KEY in .env.local.",
      503,
    );
  }

  const model =
    userCfg.gemini?.model ||
    userCfg.ai?.model ||
    process.env.GEMINI_MODEL ||
    "gemini-2.0-flash";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  let text: string;
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 1200 },
        }),
      },
    );
    if (!response.ok) {
      return jsonError(`AI provider request failed (${response.status}).`, 502);
    }
    const result = await response.json();
    text = result?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: unknown }) => typeof part.text === "string" ? part.text : "")
      .join("")
      .trim();
    if (!text) return jsonError("AI provider returned no text.", 502);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return jsonError("AI provider request timed out.", 504);
    }
    return jsonError("AI provider is unavailable.", 502);
  } finally {
    clearTimeout(timeout);
  }
  try {
    await recordAudit(auth.organizationId, auth.userId, "ai.generated", "ai_completion", null, { model });
  } catch (auditErr) {
    console.warn("[ai/generate] audit log failed (non-fatal):", auditErr);
  }
  return NextResponse.json({ data: { text, model } });
}
