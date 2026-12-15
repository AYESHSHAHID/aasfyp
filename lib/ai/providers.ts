// ============================================================
//  AAS Agent System — Unified Model Provider Interface (Phase 3)
//  Supports: Google Gemini & Any OpenAI-Compatible Endpoint
//  (Ollama, vLLM, llama.cpp, OpenRouter, Local Hermes)
//
//  Config priority (highest → lowest):
//    1. user.config.json  — user's personal machine settings
//    2. process.env       — infra / CI / deployment secrets
// ============================================================
import type { ToolDefinition } from "@/lib/agents/types";
import { readUserConfig } from "@/lib/user-config";

export interface ModelMessage {
  role: "user" | "model" | "assistant" | "system" | "tool";
  content?: string;
  toolCalls?: Array<{ id: string; name: string; args: Record<string, unknown> }>;
  toolResponse?: { name: string; content: unknown };
}

export interface ModelResponse {
  text: string;
  toolCalls: Array<{ id: string; name: string; args: Record<string, unknown> }>;
  finishReason: string;
  usage?: { promptTokens: number; candidatesTokens: number; totalTokens: number };
}

export interface AIProvider {
  name: string;
  isLocal: boolean;
  generateContent(
    messages: ModelMessage[],
    tools: ToolDefinition[],
    options?: { signal?: AbortSignal; systemInstruction?: string; temperature?: number },
  ): Promise<ModelResponse>;
}

// ── Fallback Tool Call Extractor for Weaker Models ───────────
function extractFallbackToolCalls(text: string): Array<{ id: string; name: string; args: Record<string, unknown> }> {
  const toolCalls: Array<{ id: string; name: string; args: Record<string, unknown> }> = [];

  // 1. Check for markdown code fence JSON: ```json {"tool": "create_task", "args": {...}} ```
  const jsonRegex = /```(?:json)?\s*(\{[\s\S]*?\})\s*```/g;
  let match: RegExpExecArray | null;
  while ((match = jsonRegex.exec(text)) !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      const toolName = parsed.tool || parsed.name || parsed.function;
      const toolArgs = parsed.args || parsed.arguments || parsed.parameters || {};
      if (typeof toolName === "string") {
        toolCalls.push({
          id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: toolName,
          args: toolArgs,
        });
      }
    } catch {
      // not a tool call JSON
    }
  }

  // 2. Check for Hermes / ChatML tool call format: <tool_call>{"name": "...", "arguments": {...}}</tool_call>
  const hermesRegex = /<tool_call>\s*(\{[\s\S]*?\})\s*<\/tool_call>/g;
  while ((match = hermesRegex.exec(text)) !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      if (typeof parsed.name === "string") {
        toolCalls.push({
          id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: parsed.name,
          args: parsed.arguments || {},
        });
      }
    } catch {
      // invalid json inside tool_call tag
    }
  }

  return toolCalls;
}

// ── 1. Google Gemini Provider ────────────────────────────────
export class GeminiProvider implements AIProvider {
  name = "gemini";
  isLocal = false;

  constructor(private apiKey?: string, private modelName?: string) {}

  private async resolveConfig(): Promise<{ apiKey: string; modelName: string }> {
    const cfg = await readUserConfig();
    const apiKey =
      this.apiKey ??
      cfg.gemini?.apiKey ??
      cfg.ai?.apiKey ??
      process.env.GEMINI_API_KEY ??
      "";
    const modelName =
      this.modelName ??
      cfg.gemini?.model ??
      cfg.ai?.model ??
      process.env.GEMINI_MODEL ??
      "gemini-2.0-flash";
    return { apiKey, modelName };
  }

  async generateContent(
    messages: ModelMessage[],
    tools: ToolDefinition[],
    options?: { signal?: AbortSignal; systemInstruction?: string; temperature?: number },
  ): Promise<ModelResponse> {
    const { apiKey, modelName } = await this.resolveConfig();
    if (!apiKey) throw new Error("Gemini API key is not configured. Add it to user.config.json under gemini.apiKey or set GEMINI_API_KEY.");

    const formattedContents = messages.map((m) => {
      const role = m.role === "assistant" ? "model" : m.role;
      const parts: unknown[] = [];
      if (m.content) parts.push({ text: m.content });
      if (m.toolCalls) {
        m.toolCalls.forEach((tc) => parts.push({ functionCall: { name: tc.name, args: tc.args } }));
      }
      if (m.toolResponse) {
        parts.push({ functionResponse: { name: m.toolResponse.name, response: { content: m.toolResponse.content } } });
      }
      return { role, parts };
    });

    const body: Record<string, unknown> = {
      contents: formattedContents,
      generationConfig: {
        temperature: options?.temperature ?? 0.6,
        maxOutputTokens: 2048,
      },
    };

    if (options?.systemInstruction) {
      body.systemInstruction = {
        parts: [{ text: options.systemInstruction }],
      };
    }

    if (tools.length > 0) {
      body.tools = [
        {
          functionDeclarations: tools.map((t) => ({
            name: t.name,
            description: t.description,
            parameters: t.parameters,
          })),
        },
      ];
      body.toolConfig = { functionCallingConfig: { mode: "AUTO" } };
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(body),
        signal: options?.signal,
      },
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gemini Provider Error ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const candidate = data?.candidates?.[0];
    const parts = candidate?.content?.parts ?? [];

    const text = parts
      .filter((p: any) => typeof p.text === "string")
      .map((p: any) => p.text)
      .join("")
      .trim();

    const toolCalls = parts
      .filter((p: any) => p.functionCall)
      .map((p: any) => ({
        id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: p.functionCall.name,
        args: p.functionCall.args || {},
      }));

    const usage = data?.usageMetadata;
    return {
      text,
      toolCalls,
      finishReason: candidate?.finishReason || "STOP",
      usage: usage
        ? {
            promptTokens: usage.promptTokenCount || 0,
            candidatesTokens: usage.candidatesTokenCount || 0,
            totalTokens: usage.totalTokenCount || 0,
          }
        : undefined,
    };
  }
}

// ── 2. OpenAI-Compatible Provider (Ollama / vLLM / Local Hermes) ─
export class OpenAICompatibleProvider implements AIProvider {
  name = "openai-compatible";
  isLocal: boolean;

  constructor(
    private baseUrl?: string,
    private apiKey?: string,
    private model?: string,
  ) {
    // isLocal will be resolved dynamically in resolveConfig
    this.isLocal = true;
  }

  private async resolveConfig(): Promise<{ baseUrl: string; apiKey: string; model: string }> {
    const cfg = await readUserConfig();
    const baseUrl =
      this.baseUrl ??
      cfg.ollama?.baseUrl ??
      cfg.ai?.baseUrl ??
      process.env.OLLAMA_BASE_URL ??
      "http://localhost:11434";
    // Normalize: ensure /v1 suffix for OpenAI-compatible endpoint
    const normalizedUrl = baseUrl.replace(/\/v1\/?$/, "");
    const apiKey =
      this.apiKey ??
      cfg.ollama?.apiKey ??
      process.env.OPENAI_API_KEY ??
      "dummy-key";
    const model =
      this.model ??
      cfg.ollama?.model ??
      cfg.ai?.model ??
      process.env.OLLAMA_MODEL ??
      "llama3.2:3b";
    this.isLocal = normalizedUrl.includes("localhost") || normalizedUrl.includes("127.0.0.1");
    return { baseUrl: `${normalizedUrl}/v1`, apiKey, model };
  }

  async generateContent(
    messages: ModelMessage[],
    tools: ToolDefinition[],
    options?: { signal?: AbortSignal; systemInstruction?: string; temperature?: number },
  ): Promise<ModelResponse> {
    const { baseUrl, apiKey, model } = await this.resolveConfig();
    const formattedMessages: unknown[] = [];

    if (options?.systemInstruction) {
      formattedMessages.push({ role: "system", content: options.systemInstruction });
    }

    messages.forEach((m) => {
      const role = m.role === "model" ? "assistant" : m.role;
      if (m.content) formattedMessages.push({ role, content: m.content });
      if (m.toolResponse) {
        formattedMessages.push({
          role: "tool",
          name: m.toolResponse.name,
          content: typeof m.toolResponse.content === "string" ? m.toolResponse.content : JSON.stringify(m.toolResponse.content),
        });
      }
    });

    const openAiTools = tools.map((t) => ({
      type: "function",
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));

    const body: Record<string, unknown> = {
      model: model,
      messages: formattedMessages,
      temperature: options?.temperature ?? 0.6,
    };

    if (openAiTools.length > 0) {
      body.tools = openAiTools;
    }

    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: options?.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`OpenAI Provider Error ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const choice = data?.choices?.[0];
    const message = choice?.message;
    const text = message?.content || "";

    let toolCalls = (message?.tool_calls || []).map((tc: any) => ({
      id: tc.id || `call_${Date.now()}`,
      name: tc.function?.name,
      args: typeof tc.function?.arguments === "string" ? JSON.parse(tc.function.arguments || "{}") : tc.function?.arguments || {},
    }));

    // Fallback: If weaker local model emitted JSON in text instead of tool_calls
    if (toolCalls.length === 0 && text) {
      const fallbackCalls = extractFallbackToolCalls(text);
      if (fallbackCalls.length > 0) {
        toolCalls = fallbackCalls;
      }
    }

    const usage = data?.usage;
    return {
      text,
      toolCalls,
      finishReason: choice?.finish_reason || "stop",
      usage: usage
        ? {
            promptTokens: usage.prompt_tokens || 0,
            candidatesTokens: usage.completion_tokens || 0,
            totalTokens: usage.total_tokens || 0,
          }
        : undefined,
    };
  }
}

// ── 3. Anthropic Provider ────────────────────────────────────
export class AnthropicProvider implements AIProvider {
  name = "anthropic";
  isLocal = false;

  constructor(private apiKey?: string, private modelName?: string) {}

  async generateContent(
    messages: ModelMessage[],
    tools: ToolDefinition[],
    options?: { signal?: AbortSignal; systemInstruction?: string; temperature?: number },
  ): Promise<ModelResponse> {
    const apiKey = this.apiKey ?? process.env.ANTHROPIC_API_KEY ?? "";
    const model = this.modelName ?? process.env.ANTHROPIC_MODEL ?? "claude-haiku-5-5";
    if (!apiKey) throw new Error("Anthropic API key not configured. Set ANTHROPIC_API_KEY or add key in Settings → Integrations.");

    const formattedMessages = messages.map((m) => ({
      role: m.role === "model" ? "assistant" : m.role as "user" | "assistant",
      content: m.content ?? "",
    })).filter((m) => m.role === "user" || m.role === "assistant");

    const body: Record<string, unknown> = {
      model,
      max_tokens: 2048,
      temperature: options?.temperature ?? 0.6,
      messages: formattedMessages,
    };
    if (options?.systemInstruction) body.system = options.systemInstruction;
    if (tools.length > 0) {
      body.tools = tools.map((t) => ({
        name: t.name,
        description: t.description,
        input_schema: t.parameters,
      }));
    }

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
      signal: options?.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Anthropic Provider Error ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const content: Array<{ type: string; text?: string; id?: string; name?: string; input?: unknown }> = data.content ?? [];

    const text = content.filter((c) => c.type === "text").map((c) => c.text ?? "").join("").trim();
    const toolCalls = content
      .filter((c) => c.type === "tool_use")
      .map((c) => ({
        id: c.id ?? `call_${Date.now()}`,
        name: c.name ?? "",
        args: (c.input as Record<string, unknown>) ?? {},
      }));

    const usage = data.usage;
    return {
      text,
      toolCalls,
      finishReason: data.stop_reason ?? "end_turn",
      usage: usage ? {
        promptTokens: usage.input_tokens ?? 0,
        candidatesTokens: usage.output_tokens ?? 0,
        totalTokens: (usage.input_tokens ?? 0) + (usage.output_tokens ?? 0),
      } : undefined,
    };
  }
}

/**
 * Factory to get primary AI Provider with fallback.
 * Priority: user.config.json ai.provider → env AAS_LOCAL_ONLY → preferredEngine arg → default Gemini
 */
export async function getAIProviderAsync(preferredEngine?: "gemini" | "ollama" | "local"): Promise<AIProvider> {
  const cfg = await readUserConfig();
  const userProvider = cfg.ai?.provider ?? cfg.gemini?.apiKey ? "gemini" : cfg.ollama?.baseUrl ? "ollama" : undefined;
  const engine = preferredEngine ?? userProvider;
  const isLocalOnly = process.env.AAS_LOCAL_ONLY === "true" || engine === "ollama" || engine === "local";
  if (isLocalOnly) return new OpenAICompatibleProvider();
  return new GeminiProvider();
}

/** Synchronous version for backwards compatibility — always returns a GeminiProvider that resolves config lazily */
export function getAIProvider(preferredEngine?: "gemini" | "ollama" | "local"): AIProvider {
  const isLocalOnly = process.env.AAS_LOCAL_ONLY === "true" || preferredEngine === "ollama" || preferredEngine === "local";
  if (isLocalOnly) return new OpenAICompatibleProvider();
  return new GeminiProvider();
}
