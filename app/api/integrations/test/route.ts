import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireOrganization } from "@/lib/auth";
import { query } from "@/lib/postgres";
import { readUserConfig } from "@/lib/user-config";

type ConnectorStatus = {
  name: string;
  status: "ok" | "warn" | "error";
  message: string;
};

// ── GET /api/integrations/test — check every connector ───────
export async function GET(request: NextRequest) {
  let auth;
  try { auth = await requireOrganization(request); }
  catch (error) { return authErrorResponse(error); }

  const results: ConnectorStatus[] = [];

  // 1. Database
  try {
    await query("SELECT 1");
    results.push({ name: "database", status: "ok", message: "PostgreSQL reachable." });
  } catch (e) {
    results.push({ name: "database", status: "error", message: `DB error: ${e instanceof Error ? e.message : String(e)}` });
  }

  // 2. Gemini (env key)
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey && geminiKey.length > 10) {
    results.push({ name: "gemini", status: "ok", message: "GEMINI_API_KEY present." });
  } else {
    results.push({ name: "gemini", status: "warn", message: "GEMINI_API_KEY not set — AI features degraded." });
  }

  // 3. User config connectors
  let cfg;
  try {
    cfg = await readUserConfig();
  } catch {
    cfg = null;
  }

  // Instagram
  const igToken = cfg?.social?.instagramAccessToken;
  results.push(
    igToken && igToken.length > 10
      ? { name: "instagram", status: "ok", message: "Instagram access token configured." }
      : { name: "instagram", status: "warn", message: "Instagram not configured (social.instagramAccessToken in user.config.json)." },
  );

  // WhatsApp
  const waToken = cfg?.social?.whatsappAccessToken;
  results.push(
    waToken && waToken.length > 10
      ? { name: "whatsapp", status: "ok", message: "WhatsApp Business token configured." }
      : { name: "whatsapp", status: "warn", message: "WhatsApp not configured (social.whatsappAccessToken in user.config.json)." },
  );

  // LinkedIn — stored as integration_account in DB
  try {
    const li = await query(
      `SELECT id FROM integration_accounts
       WHERE organization_id = $1 AND provider = 'linkedin' AND deleted_at IS NULL
       LIMIT 1`,
      [auth.organizationId],
    );
    results.push(
      li.rows.length > 0
        ? { name: "linkedin", status: "ok", message: "LinkedIn OAuth account connected." }
        : { name: "linkedin", status: "warn", message: "LinkedIn not connected — visit Integrations to link your account." },
    );
  } catch {
    results.push({ name: "linkedin", status: "warn", message: "Could not check LinkedIn integration." });
  }

  // Calendar (Google/MS OAuth)
  const gcalId = cfg?.calendar?.googleClientId;
  const msCalId = cfg?.calendar?.microsoftClientId;
  if ((gcalId && gcalId.length > 5) || (msCalId && msCalId.length > 5)) {
    results.push({ name: "calendar", status: "ok", message: "Calendar OAuth credentials configured." });
  } else {
    results.push({ name: "calendar", status: "warn", message: "No calendar OAuth configured — using internal calendar only." });
  }

  // Voice TTS (Piper)
  const piperBin = cfg?.voice?.piperBin;
  const piperModel = cfg?.voice?.piperModel;
  if (piperBin && piperBin.length > 1 && piperModel && piperModel.length > 1) {
    results.push({ name: "voice_tts", status: "ok", message: `Piper TTS configured: ${piperBin}` });
  } else {
    results.push({ name: "voice_tts", status: "warn", message: "Piper TTS not configured — set voice.piperBin and voice.piperModel in user.config.json." });
  }

  // Voice STT (Whisper)
  const whisperBin = cfg?.voice?.whisperBin;
  if (whisperBin && whisperBin.length > 1) {
    results.push({ name: "voice_stt", status: "ok", message: `Whisper STT configured: ${whisperBin}` });
  } else {
    results.push({ name: "voice_stt", status: "warn", message: "Whisper STT not configured — set voice.whisperBin in user.config.json." });
  }

  const allOk = results.every((r) => r.status === "ok");
  const hasErrors = results.some((r) => r.status === "error");

  return NextResponse.json({
    data: {
      overall: hasErrors ? "error" : allOk ? "ok" : "warn",
      connectors: results,
    },
  });
}
