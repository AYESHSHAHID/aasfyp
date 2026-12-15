/**
 * lib/ai/inference-engine.ts
 * ──────────────────────────
 * BYOK inference layer: routes calls to the best available provider
 * for each org, with semantic caching and automatic fallback.
 *
 * Priority per org:
 *   1. Keys in org_provider_keys vault (BYOK)
 *   2. System env vars / user.config.json (default)
 *
 * Routing matrix:
 *   "cheap"  → groq → ollama → gemini
 *   "text"   → gemini → openai → anthropic → groq → mistral → together → fireworks
 *   "video"  → gemini (Veo 2) → runway
 */

import { createHash } from "node:crypto";
import { query } from "@/lib/postgres";
import {
  GeminiProvider, OpenAICompatibleProvider, AnthropicProvider,
  type ModelMessage, type ModelResponse, type AIProvider,
} from "@/lib/ai/providers";
import { getProviderKey, type ProviderName } from "@/lib/ai/key-vault";
import type { ToolDefinition } from "@/lib/agents/types";

// ── Provider → base URL for OpenAI-compatible endpoints ──────────
const OPENAI_COMPAT_URLS: Partial<Record<ProviderName, string>> = {
  openai:    "https://api.openai.com",
  groq:      "https://api.groq.com/openai",
  mistral:   "https://api.mistral.ai",
  together:  "https://api.together.xyz",
  fireworks: "https://api.fireworks.ai/inference",
  ollama:    "http://localhost:11434",
};

const DEFAULT_MODELS: Partial<Record<ProviderName, string>> = {
  openai:    "gpt-4o-mini",
  anthropic: "claude-haiku-5-5",
  gemini:    "gemini-2.0-flash",
  groq:      "llama-3.3-70b-versatile",
  mistral:   "mistral-small-latest",
  together:  "meta-llama/Llama-3.3-70B-Instruct-Turbo",
  fireworks: "accounts/fireworks/models/llama-v3p3-70b-instruct",
  ollama:    "llama3.2:3b",
};

// ── Provider chain per task type ──────────────────────────────────
const CHAIN: Record<string, ProviderName[]> = {
  cheap:  ["groq", "ollama", "gemini", "together", "fireworks"],
  text:   ["gemini", "openai", "anthropic", "groq", "mistral", "together", "fireworks"],
  video:  ["gemini"],
  default:["gemini", "openai", "anthropic", "groq"],
};

export type TaskType = "cheap" | "text" | "video" | "default";

export interface InferenceResult extends ModelResponse {
  provider: ProviderName;
  model: string;
  cacheHit: boolean;
  latencyMs: number;
}

// ── Build a provider instance with the org's key ──────────────────
async function buildProvider(orgId: string, name: ProviderName): Promise<AIProvider | null> {
  const record = await getProviderKey(orgId, name).catch(() => null);

  if (name === "gemini") {
    const apiKey = record?.apiKey ?? process.env.GEMINI_API_KEY ?? "";
    if (!apiKey) return null;
    return new GeminiProvider(apiKey, record?.modelOverride);
  }

  if (name === "anthropic") {
    const apiKey = record?.apiKey ?? process.env.ANTHROPIC_API_KEY ?? "";
    if (!apiKey) return null;
    return new AnthropicProvider(apiKey, record?.modelOverride);
  }

  if (name in OPENAI_COMPAT_URLS) {
    const apiKey = record?.apiKey
      ?? (name === "openai" ? process.env.OPENAI_API_KEY : undefined)
      ?? (name === "ollama" ? (process.env.OLLAMA_API_KEY ?? "dummy") : undefined)
      ?? "";
    if (!apiKey) return null;
    const baseUrl = record?.baseUrlOverride ?? OPENAI_COMPAT_URLS[name]!;
    const model = record?.modelOverride ?? DEFAULT_MODELS[name];
    return new OpenAICompatibleProvider(baseUrl, apiKey, model);
  }

  return null;
}

// ── Cache ─────────────────────────────────────────────────────────
function cacheKey(orgId: string, provider: string, model: string, prompt: string): string {
  return createHash("sha256")
    .update(`${orgId}:${provider}:${model}:${prompt}`)
    .digest("hex");
}

async function cacheGet(orgId: string, key: string): Promise<string | null> {
  try {
    const r = await query<{ response_text: string }>(
      `update inference_cache
       set hit_count = hit_count + 1
       where organization_id = $1 and cache_key = $2 and expires_at > now()
       returning response_text`,
      [orgId, key],
    );
    return r.rows[0]?.response_text ?? null;
  } catch {
    return null;
  }
}

async function cacheSet(
  orgId: string, key: string, text: string,
  provider: string, model: string, promptTokens: number, ttlMs: number,
): Promise<void> {
  try {
    const expiresAt = new Date(Date.now() + ttlMs).toISOString();
    await query(
      `insert into inference_cache
         (organization_id, cache_key, response_text, provider, model, tokens_saved, expires_at)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (organization_id, cache_key) do update set
         hit_count    = inference_cache.hit_count + 1,
         expires_at   = excluded.expires_at,
         tokens_saved = inference_cache.tokens_saved + excluded.tokens_saved`,
      [orgId, key, text, provider, model, promptTokens, expiresAt],
    );
  } catch {
    // non-fatal
  }
}

async function trackUsage(
  orgId: string, provider: string, model: string,
  promptTokens: number, completionTokens: number,
  cacheHit: boolean, latencyMs: number, taskType: string,
): Promise<void> {
  try {
    await query(
      `insert into inference_usage
         (organization_id, provider, model, prompt_tokens, completion_tokens,
          cache_hit, latency_ms, task_type)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [orgId, provider, model, promptTokens, completionTokens, cacheHit, latencyMs, taskType],
    );
  } catch {
    // non-fatal
  }
}

// ── Main entry point ──────────────────────────────────────────────
export async function inferenceGenerate(
  orgId: string,
  messages: ModelMessage[],
  tools: ToolDefinition[],
  options?: {
    taskType?: TaskType;
    signal?: AbortSignal;
    systemInstruction?: string;
    temperature?: number;
    noCache?: boolean;
    cacheTtlMs?: number;
  },
): Promise<InferenceResult> {
  const taskType = options?.taskType ?? "default";
  const chain = CHAIN[taskType] ?? CHAIN.default;
  const ttl = options?.cacheTtlMs ?? (taskType === "cheap" ? 3_600_000 : 21_600_000);

  // Build a cache key from the last user message
  const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const errors: string[] = [];

  for (const providerName of chain) {
    const provider = await buildProvider(orgId, providerName);
    if (!provider) continue;

    const model = DEFAULT_MODELS[providerName] ?? providerName;
    const ck = cacheKey(orgId, providerName, model, lastUserMsg);

    // Cache check
    if (!options?.noCache) {
      const cached = await cacheGet(orgId, ck);
      if (cached) {
        void trackUsage(orgId, providerName, model, 0, 0, true, 0, taskType);
        return { text: cached, toolCalls: [], finishReason: "cache", cacheHit: true, latencyMs: 0, provider: providerName, model };
      }
    }

    // Live call
    const t0 = Date.now();
    try {
      const result = await provider.generateContent(messages, tools, {
        signal: options?.signal,
        systemInstruction: options?.systemInstruction,
        temperature: options?.temperature,
      });
      const latencyMs = Date.now() - t0;
      const promptTokens = result.usage?.promptTokens ?? 0;
      const completionTokens = result.usage?.candidatesTokens ?? 0;

      if (result.text && !options?.noCache) {
        void cacheSet(orgId, ck, result.text, providerName, model, promptTokens, ttl);
      }
      void trackUsage(orgId, providerName, model, promptTokens, completionTokens, false, latencyMs, taskType);

      return { ...result, provider: providerName, model, cacheHit: false, latencyMs };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`[${providerName}] ${msg.slice(0, 120)}`);
      // Try next provider in chain
    }
  }

  throw new Error(
    `All providers failed for task "${taskType}" in org ${orgId}.\n` +
    errors.map((e, i) => `  ${i + 1}. ${e}`).join("\n"),
  );
}

// ── Usage summary for cost dashboard ─────────────────────────────
export async function getUsageSummary(
  orgId: string,
  since?: Date,
): Promise<Array<{ provider: string; model: string; calls: number; promptTokens: number; completionTokens: number; cacheHits: number; avgLatencyMs: number }>> {
  const sinceTs = (since ?? new Date(Date.now() - 30 * 86400_000)).toISOString();
  const r = await query<{
    provider: string; model: string; calls: string;
    prompt_tokens: string; completion_tokens: string;
    cache_hits: string; avg_latency: string;
  }>(
    `select provider, model,
            count(*)                                     as calls,
            sum(prompt_tokens)                           as prompt_tokens,
            sum(completion_tokens)                       as completion_tokens,
            count(*) filter (where cache_hit)            as cache_hits,
            round(avg(latency_ms) filter (where latency_ms is not null)) as avg_latency
     from inference_usage
     where organization_id = $1 and created_at >= $2
     group by provider, model
     order by calls desc`,
    [orgId, sinceTs],
  );
  return r.rows.map((row) => ({
    provider: row.provider,
    model: row.model,
    calls: parseInt(row.calls, 10),
    promptTokens: parseInt(row.prompt_tokens, 10),
    completionTokens: parseInt(row.completion_tokens, 10),
    cacheHits: parseInt(row.cache_hits, 10),
    avgLatencyMs: parseInt(row.avg_latency, 10) || 0,
  }));
}
