/**
 * lib/ai/router.ts
 * ─────────────────
 * Cost-aware AI router. Routes tasks to Ollama (free, local) or Gemini (paid)
 * based on task complexity.
 *
 * Rules:
 *   CHEAP  tasks (< 150 tokens, single-purpose) → Ollama
 *   COMPLEX tasks (strategy, long-form, multi-step) → Gemini
 *
 * Falls back to Gemini if OLLAMA_BASE_URL is not set.
 */

export type TaskComplexity = "cheap" | "complex";

export type RouterInput = {
  prompt: string;
  systemPrompt?: string;
  complexity?: TaskComplexity;
  maxTokens?: number;
};

export type RouterResult = {
  text: string;
  model: string;
  engine: "ollama" | "gemini";
  tokensEstimate: number;
};

// Rough token estimate (1 token ≈ 4 chars)
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function detectComplexity(prompt: string): TaskComplexity {
  const lower = prompt.toLowerCase();
  const cheapKeywords = [
    "hashtag", "caption", "classify", "label", "tag",
    "category", "summarize in one line", "one sentence",
    "extract keywords", "sentiment", "emoji",
  ];
  const isShort = estimateTokens(prompt) < 80;
  const isCheap = cheapKeywords.some(k => lower.includes(k));
  return isShort && isCheap ? "cheap" : "complex";
}

// ── Ollama (local) ────────────────────────────────────────────────────────────
async function callOllama(input: RouterInput): Promise<string> {
  const baseUrl = process.env.OLLAMA_BASE_URL ?? "http://localhost:11434";
  const model   = process.env.OLLAMA_MODEL ?? "llama3.2:3b";

  const messages = [];
  if (input.systemPrompt) messages.push({ role: "system", content: input.systemPrompt });
  messages.push({ role: "user", content: input.prompt });

  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, stream: false }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    throw new Error(`Ollama error ${response.status}: ${await response.text()}`);
  }

  const data = await response.json() as { message?: { content?: string }; error?: string };
  if (data.error) throw new Error(data.error);
  return data.message?.content ?? "";
}

// ── Gemini (paid) ─────────────────────────────────────────────────────────────
async function callGemini(input: RouterInput): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set.");

  const modelName = process.env.GEMINI_MODEL || "gemini-2.0-flash";

  const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
  if (input.systemPrompt) {
    contents.push({ role: "user", parts: [{ text: `[SYSTEM INSTRUCTION]\n${input.systemPrompt}` }] });
    contents.push({ role: "model", parts: [{ text: "Understood. I will strictly adhere to these instructions." }] });
  }
  contents.push({ role: "user", parts: [{ text: input.prompt }] });

  const body: Record<string, unknown> = {
    contents,
    generationConfig: input.maxTokens ? { maxOutputTokens: input.maxTokens } : undefined,
  };

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Gemini API error ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini returned empty response.");
  return text;
}

// ── Main router ───────────────────────────────────────────────────────────────
export async function routeAI(input: RouterInput): Promise<RouterResult> {
  const complexity = input.complexity ?? detectComplexity(input.prompt);
  const ollamaUrl  = process.env.OLLAMA_BASE_URL;
  const tokensEstimate = estimateTokens(input.prompt);

  // Use Ollama for cheap tasks if available
  if (complexity === "cheap" && ollamaUrl) {
    try {
      const text = await callOllama(input);
      const model = process.env.OLLAMA_MODEL ?? "llama3.2:3b";
      return { text, model, engine: "ollama", tokensEstimate };
    } catch (err) {
      // Fall through to Gemini
      console.warn("[ai-router] Ollama failed, falling back to Gemini:", err);
    }
  }

  // Gemini for complex tasks or Ollama fallback
  const text = await callGemini(input);
  const model = process.env.GEMINI_MODEL ?? "gemini-2.0-flash";
  return { text, model, engine: "gemini", tokensEstimate };
}

/** Convenience wrapper — cheap tasks (hashtags, captions, classification) */
export async function routeCheap(prompt: string, systemPrompt?: string): Promise<string> {
  const result = await routeAI({ prompt, systemPrompt, complexity: "cheap" });
  return result.text;
}

/** Convenience wrapper — complex tasks (strategy, long-form writing) */
export async function routeComplex(prompt: string, systemPrompt?: string): Promise<string> {
  const result = await routeAI({ prompt, systemPrompt, complexity: "complex" });
  return result.text;
}

