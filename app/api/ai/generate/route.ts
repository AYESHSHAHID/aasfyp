import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireOrganization, type AuthContext } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";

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

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return jsonError("AI generation is not configured. Set GEMINI_API_KEY.", 503);

  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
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
  } catch {
    return jsonError("AI response was generated but could not be audit-logged.", 503);
  }
  return NextResponse.json({ data: { text, model } });
}
