import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireOrganization } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/api-utils";
import {
  saveProviderKey, listProviderKeys, deleteProviderKey,
  setProviderKeyEnabled, markProviderKeyVerified, getProviderKey,
  type ProviderName,
} from "@/lib/ai/key-vault";
import { GeminiProvider, OpenAICompatibleProvider, AnthropicProvider } from "@/lib/ai/providers";

const VALID_PROVIDERS: ProviderName[] = [
  "openai", "anthropic", "gemini", "groq",
  "runway", "mistral", "together", "fireworks", "ollama",
];

// ── GET  /api/integrations/keys — list saved keys (masked) ───────
export async function GET(request: NextRequest) {
  try {
    const auth = await requireOrganization(request);
    const keys = await listProviderKeys(auth.organizationId);
    return NextResponse.json({ data: keys });
  } catch (error) {
    return authErrorResponse(error);
  }
}

// ── POST /api/integrations/keys — save / update a key ────────────
export async function POST(request: NextRequest) {
  let auth;
  try { auth = await requireOrganization(request); }
  catch (error) { return authErrorResponse(error); }

  const body = await readJson(request);
  if (!body) return jsonError("Request body is required.");

  const provider = typeof body.provider === "string" ? body.provider as ProviderName : null;
  if (!provider || !VALID_PROVIDERS.includes(provider)) {
    return jsonError(`provider must be one of: ${VALID_PROVIDERS.join(", ")}.`);
  }

  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  if (!apiKey) return jsonError("apiKey is required.");

  const modelOverride = typeof body.modelOverride === "string" && body.modelOverride.trim()
    ? body.modelOverride.trim() : undefined;
  const baseUrlOverride = typeof body.baseUrlOverride === "string" && body.baseUrlOverride.trim()
    ? body.baseUrlOverride.trim() : undefined;

  const id = await saveProviderKey(auth.organizationId, provider, apiKey, { modelOverride, baseUrlOverride });

  // Optionally verify the key right away (best-effort, non-blocking)
  verifyKeyAsync(auth.organizationId, provider, apiKey, modelOverride);

  return NextResponse.json({ data: { id, provider, verified: "pending" } }, { status: 201 });
}

// ── PATCH /api/integrations/keys — enable/disable a key ──────────
export async function PATCH(request: NextRequest) {
  let auth;
  try { auth = await requireOrganization(request); }
  catch (error) { return authErrorResponse(error); }

  const body = await readJson(request);
  if (!body) return jsonError("Request body is required.");

  const provider = typeof body.provider === "string" ? body.provider as ProviderName : null;
  if (!provider || !VALID_PROVIDERS.includes(provider)) {
    return jsonError("Invalid provider.");
  }
  const enabled = typeof body.enabled === "boolean" ? body.enabled : null;
  if (enabled === null) return jsonError("enabled (boolean) is required.");

  await setProviderKeyEnabled(auth.organizationId, provider, enabled);
  return NextResponse.json({ data: { provider, enabled } });
}

// ── DELETE /api/integrations/keys?provider=openai — remove ───────
export async function DELETE(request: NextRequest) {
  let auth;
  try { auth = await requireOrganization(request); }
  catch (error) { return authErrorResponse(error); }

  const provider = request.nextUrl.searchParams.get("provider") as ProviderName | null;
  if (!provider || !VALID_PROVIDERS.includes(provider)) {
    return jsonError("provider query parameter is required.");
  }

  await deleteProviderKey(auth.organizationId, provider);
  return NextResponse.json({ data: { deleted: true } });
}

// ── Async key verification (fire-and-forget) ──────────────────────
async function verifyKeyAsync(
  orgId: string,
  provider: ProviderName,
  apiKey: string,
  modelOverride?: string,
): Promise<void> {
  try {
    const testMsg = [{ role: "user" as const, content: "ping" }];

    if (provider === "gemini") {
      await new GeminiProvider(apiKey, modelOverride).generateContent(testMsg, [], { temperature: 0 });
    } else if (provider === "anthropic") {
      await new AnthropicProvider(apiKey, modelOverride).generateContent(testMsg, [], { temperature: 0 });
    } else if (["openai","groq","mistral","together","fireworks","ollama"].includes(provider)) {
      const URLS: Record<string, string> = {
        openai:    "https://api.openai.com",
        groq:      "https://api.groq.com/openai",
        mistral:   "https://api.mistral.ai",
        together:  "https://api.together.xyz",
        fireworks: "https://api.fireworks.ai/inference",
        ollama:    "http://localhost:11434",
      };
      await new OpenAICompatibleProvider(URLS[provider], apiKey, modelOverride)
        .generateContent(testMsg, [], { temperature: 0 });
    } else {
      return; // runway: no text endpoint to verify
    }

    await markProviderKeyVerified(orgId, provider);
  } catch {
    // verification failure is non-fatal
  }
}
