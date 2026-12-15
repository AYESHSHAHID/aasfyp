// ============================================================
//  POST /api/voice/jarvis
//  Audio blob  → Whisper STT → orchestrate() → Piper TTS → response
//  Also accepts JSON { text } to skip STT for text-only mode
// ============================================================
import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireOrganization } from "@/lib/auth";
import { orchestrate } from "@/lib/agents/orchestrator";
import { readUserConfig } from "@/lib/user-config";
import { exec } from "node:child_process";
import { writeFile, readFile, unlink, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import os from "node:os";

// ── Whisper STT ──────────────────────────────────────────────────────────────
async function transcribeAudio(audioBuffer: Buffer, whisperBin: string, whisperModel: string): Promise<string> {
  const tmpDir = path.join(os.tmpdir(), "aas-whisper");
  await mkdir(tmpDir, { recursive: true });

  const id = randomUUID();
  const wavPath = path.join(tmpDir, `${id}.wav`);
  const txtPath = path.join(tmpDir, `${id}.txt`);

  await writeFile(wavPath, audioBuffer);

  await new Promise<void>((resolve, reject) => {
    const modelArg = whisperModel ? `--model ${whisperModel}` : "";
    const cmd = `"${whisperBin}" ${modelArg} --output-file "${path.join(tmpDir, id)}" --output-txt "${wavPath}"`;
    exec(cmd, { timeout: 60_000 }, (err) => {
      if (err) reject(err); else resolve();
    });
  });

  let transcript = "";
  try {
    transcript = (await readFile(txtPath, "utf8")).trim();
  } catch {
    // some whisper builds output .txt with trailing newline — try without
  }

  // Clean up temp files
  await Promise.allSettled([unlink(wavPath), unlink(txtPath)]);

  return transcript;
}

// ── Piper TTS ────────────────────────────────────────────────────────────────
async function synthesizeSpeech(text: string, piperBin: string, piperModel: string, outputDir: string): Promise<Buffer | null> {
  try {
    await mkdir(outputDir, { recursive: true });
    const id = randomUUID();
    const wavPath = path.join(outputDir, `${id}.wav`);

    await new Promise<void>((resolve, reject) => {
      const cmd = `echo "${text.replace(/"/g, '\\"')}" | "${piperBin}" --model "${piperModel}" --output_file "${wavPath}"`;
      exec(cmd, { timeout: 30_000 }, (err) => {
        if (err) reject(err); else resolve();
      });
    });

    const audio = await readFile(wavPath);
    await unlink(wavPath).catch(() => null);
    return audio;
  } catch {
    return null;
  }
}

// ── Main handler ─────────────────────────────────────────────────────────────
export async function POST(request: NextRequest) {
  let auth;
  try { auth = await requireOrganization(request); }
  catch (error) { return authErrorResponse(error); }

  const cfg = await readUserConfig().catch(() => null);
  const contentType = request.headers.get("content-type") ?? "";

  let userText = "";

  // ── Accept multipart audio OR JSON text ──────────────────
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const audioFile = form.get("audio");

    if (!audioFile || typeof audioFile === "string") {
      return NextResponse.json({ error: "No audio file in form data." }, { status: 400 });
    }

    const whisperBin = cfg?.voice?.whisperBin;
    if (!whisperBin) {
      return NextResponse.json({ error: "Whisper STT not configured. Add voice.whisperBin to user.config.json." }, { status: 503 });
    }

    const buffer = Buffer.from(await audioFile.arrayBuffer());
    const whisperModel = cfg?.voice?.whisperModel ?? "";
    userText = await transcribeAudio(buffer, whisperBin, whisperModel);

    if (!userText) {
      return NextResponse.json({ error: "Could not transcribe audio." }, { status: 422 });
    }
  } else {
    // JSON text mode
    let body: { text?: string } = {};
    try { body = await request.json(); } catch { /* empty body */ }
    userText = typeof body.text === "string" ? body.text.trim() : "";
    if (!userText) {
      return NextResponse.json({ error: "text is required." }, { status: 400 });
    }
  }

  // ── Orchestrate ──────────────────────────────────────────
  const ctx = {
    userId: auth.userId,
    organizationId: auth.organizationId,
    userEmail: auth.email,
    displayName: auth.displayName,
    role: auth.role as "owner" | "admin" | "operator" | "viewer",
  };

  const result = await orchestrate(userText, ctx);

  // ── TTS synthesis (optional) ──────────────────────────────
  let audioBase64: string | null = null;
  const piperBin = cfg?.voice?.piperBin;
  const piperModel = cfg?.voice?.piperModel;
  const piperOutputDir = cfg?.voice?.piperOutputDir ?? "./.tmp/tts";

  if (piperBin && piperModel && result.answer) {
    const shortAnswer = result.answer.length > 500 ? result.answer.slice(0, 500) + "…" : result.answer;
    const audio = await synthesizeSpeech(shortAnswer, piperBin, piperModel, piperOutputDir);
    if (audio) {
      audioBase64 = audio.toString("base64");
    }
  }

  return NextResponse.json({
    data: {
      transcript: userText,
      answer: result.answer,
      agentLog: result.agentLog ?? [],
      toolCalls: result.toolCalls ?? [],
      audioBase64,
    },
  });
}
