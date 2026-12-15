import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireOrganization } from "@/lib/auth";
import { readUserConfig } from "@/lib/user-config";

export async function POST(request: NextRequest) {
  try { await requireOrganization(request); }
  catch (error) { return authErrorResponse(error); }

  let formData: FormData;
  try { formData = await request.formData(); }
  catch { return NextResponse.json({ error: "Invalid form data." }, { status: 400 }); }

  const audio = formData.get("audio") as File | null;
  if (!audio || audio.size === 0) {
    return NextResponse.json({ error: "No audio received." }, { status: 400 });
  }

  const userCfg = await readUserConfig();
  const apiKey = userCfg.gemini?.apiKey || userCfg.ai?.apiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "No Gemini API key configured. Add GEMINI_API_KEY to .env.local." },
      { status: 503 }
    );
  }

  const model = userCfg.gemini?.model || process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const arrayBuffer = await audio.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");
  // Strip codec params — Gemini only accepts base MIME types like "audio/webm"
  const mimeType = (audio.type || "audio/webm").split(";")[0].trim();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{
            parts: [
              { inlineData: { mimeType, data: base64 } },
              { text: "Transcribe this audio. Return only the spoken words, no commentary." },
            ],
          }],
          generationConfig: { temperature: 0, maxOutputTokens: 500 },
        }),
      }
    );

    if (!res.ok) {
      const err = await res.json().catch(() => null);
      return NextResponse.json(
        { error: err?.error?.message ?? `Transcription failed (${res.status}).` },
        { status: 502 }
      );
    }

    const result = await res.json();
    const transcript: string = (result?.candidates?.[0]?.content?.parts ?? [])
      .map((p: { text?: unknown }) => (typeof p.text === "string" ? p.text : ""))
      .join("")
      .trim();

    if (!transcript) {
      return NextResponse.json({ error: "No speech detected in audio." }, { status: 422 });
    }

    return NextResponse.json({ data: { transcript } });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return NextResponse.json({ error: "Transcription timed out." }, { status: 504 });
    }
    return NextResponse.json({ error: "Transcription service unavailable." }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
