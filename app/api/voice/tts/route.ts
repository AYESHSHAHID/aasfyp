import { execFile } from "node:child_process";
import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireOrganization } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";
import { readUserConfig } from "@/lib/user-config";

function runPiper(binary: string, model: string, outputFile: string, text: string) {
  return new Promise<void>((resolve, reject) => {
    const process = execFile(binary, ["--model", model, "--output_file", outputFile]);
    process.on("error", reject);
    process.on("exit", (code) => code === 0 ? resolve() : reject(new Error(`Piper exited with code ${code ?? "unknown"}.`)));
    process.stdin?.end(text);
  });
}

export async function POST(request: NextRequest) {
  try {
    await requireOrganization(request);
  } catch (error) {
    return authErrorResponse(error);
  }
  const body = await readJson(request);
  const text = body && requireText(body, "text");
  if (!text) return jsonError("Text is required.");
  if (text.length > 4000) return jsonError("Text must be 4000 characters or fewer.");

  const config = await readUserConfig();
  // Resolution order: user.config.json → process.env → hard default
  const piperBin = config.voice?.piperBin || process.env.PIPER_BIN;
  const model = config.voice?.piperModel || process.env.PIPER_MODEL;
  if (!piperBin || !model) {
    return jsonError("Local Piper TTS is not configured. Add piperBin and piperModel to user.config.json under \"voice\", or set PIPER_BIN and PIPER_MODEL in .env.local.", 503);
  }

  const outputDirectory =
    config.voice?.piperOutputDir ||
    process.env.PIPER_OUTPUT_DIR ||
    path.join(process.cwd(), ".tmp", "tts");
  const outputFile = path.join(outputDirectory, `${crypto.randomUUID()}.wav`);
  try {
    await mkdir(outputDirectory, { recursive: true });
    await runPiper(piperBin, model, outputFile, text);
    const audio = await readFile(outputFile);
    return new NextResponse(audio, { status: 200, headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[voice/tts] error:", error);
    return jsonError("Text-to-speech synthesis failed.", 502);
  } finally {
    await rm(outputFile, { force: true }).catch(() => undefined);
  }
}
