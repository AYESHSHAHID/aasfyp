import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export type UserConfig = {
  /** AI provider settings — Gemini or any OpenAI-compatible endpoint (Ollama, vLLM, etc.) */
  ai?: Record<string, string>;
  /** Ollama local model settings (overrides generic ai section for local inference) */
  ollama?: Record<string, string>;
  /** Google Gemini settings (overrides generic ai section for cloud inference) */
  gemini?: Record<string, string>;
  /** MCP (Model Context Protocol) server connections */
  mcp?: Record<string, string>;
  database?: Record<string, string>;
  calendar?: Record<string, string>;
  social?: Record<string, string>;
  voice?: Record<string, string>;
};

const configPath = path.join(process.cwd(), "user.config.json");

const defaultConfig: UserConfig = {
  ai: { provider: "gemini", apiKey: "", baseUrl: "", model: "" },
  ollama: { baseUrl: "http://localhost:11434", model: "llama3.2:3b", apiKey: "" },
  gemini: { apiKey: "", model: "gemini-2.5-flash" },
  mcp: { serverUrl: "", apiKey: "" },
  database: { url: "" },
  calendar: { googleClientId: "", googleClientSecret: "", microsoftClientId: "", microsoftClientSecret: "" },
  social: { metaAppId: "", metaAppSecret: "", whatsappAccessToken: "", instagramAccessToken: "", instagramAccountId: "" },
  voice: { piperBin: "piper", piperModel: "", piperOutputDir: "./.tmp/tts", whisperBin: "", whisperModel: "" },
};

export async function readUserConfig(): Promise<UserConfig> {
  try {
    return { ...defaultConfig, ...JSON.parse(await readFile(configPath, "utf8")) };
  } catch {
    return defaultConfig;
  }
}

export async function writeUserConfig(patch: UserConfig): Promise<UserConfig> {
  const config = await readUserConfig();
  const next: UserConfig = { ...config };
  for (const section of Object.keys(patch) as Array<keyof UserConfig>) {
    const incoming = patch[section] ?? {};
    const preserved = Object.fromEntries(Object.entries(incoming).map(([key, value]) => [
      key,
      value === "********" ? config[section]?.[key] ?? "" : value,
    ]));
    next[section] = { ...(config[section] ?? {}), ...preserved };
  }
  const temporaryPath = `${configPath}.tmp`;
  await mkdir(path.dirname(configPath), { recursive: true });
  await writeFile(temporaryPath, `${JSON.stringify(next, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  await rename(temporaryPath, configPath);
  return next;
}

export function configStatus(config: UserConfig) {
  const value = (section: keyof UserConfig, key: string) => Boolean(config[section]?.[key]);
  const geminiKey = config.gemini?.apiKey || config.ai?.apiKey;
  const ollamaUrl = config.ollama?.baseUrl || config.ai?.baseUrl;
  return {
    database: value("database", "url") ? "configured" : "missing",
    ai: geminiKey
      ? "configured (Gemini)"
      : ollamaUrl
      ? "configured (Ollama)"
      : "missing",
    gemini: geminiKey ? "configured" : "missing",
    ollama: ollamaUrl ? "configured" : "missing",
    mcp: value("mcp", "serverUrl") ? "configured" : "missing",
    googleCalendar: value("calendar", "googleClientId") && value("calendar", "googleClientSecret") ? "configured" : "missing",
    microsoftCalendar: value("calendar", "microsoftClientId") && value("calendar", "microsoftClientSecret") ? "configured" : "missing",
    whatsapp: value("social", "whatsappAccessToken") ? "configured" : "missing",
    instagram: value("social", "instagramAccessToken") && value("social", "instagramAccountId") ? "configured" : "missing",
    piper: value("voice", "piperModel") ? "configured" : "missing",
    whisper: value("voice", "whisperBin") && value("voice", "whisperModel") ? "configured" : "missing",
  };
}

export function publicConfig(config: UserConfig) {
  const redact = (section: Record<string, string> = {}) => Object.fromEntries(Object.entries(section).map(([key, value]) => [key, value ? "********" : ""]));
  return {
    ai: { ...redact(config.ai), provider: config.ai?.provider ?? "gemini", baseUrl: config.ai?.baseUrl ?? "", model: config.ai?.model ?? "" },
    ollama: { ...redact(config.ollama), baseUrl: config.ollama?.baseUrl ?? "http://localhost:11434", model: config.ollama?.model ?? "llama3.2:3b" },
    gemini: { ...redact(config.gemini), model: config.gemini?.model ?? "gemini-2.5-flash" },
    mcp: { ...redact(config.mcp), serverUrl: config.mcp?.serverUrl ?? "" },
    database: redact(config.database),
    calendar: redact(config.calendar),
    social: redact(config.social),
    voice: { ...redact(config.voice), piperBin: config.voice?.piperBin ?? "piper", piperOutputDir: config.voice?.piperOutputDir ?? "./.tmp/tts", whisperBin: config.voice?.whisperBin ?? "" },
  };
}
