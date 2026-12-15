// ============================================================
//  AAS — Veo 2 Video Generation Client
//  Uses Google Gen AI SDK (@google/genai) which supports both
//  AI Studio (API key) and Vertex AI (GCP project + region).
//
//  Config priority: user.config.json → process.env
//  Access: https://aistudio.google.com (AI Studio key)
//          or Vertex AI with GCP_PROJECT + GCP_LOCATION
// ============================================================
import { GoogleGenAI } from "@google/genai";
import { readUserConfig } from "@/lib/user-config";

export interface VeoVideoRequest {
  prompt: string;
  negativePrompt?: string;
  durationSeconds?: number;
  aspectRatio?: "16:9" | "9:16" | "1:1";
  numberOfVideos?: 1 | 2;
}

export interface VeoVideoResult {
  videos: Array<{
    uri: string;
    mimeType: string;
    durationSeconds: number;
  }>;
  model: string;
  operationName: string;
}

export interface VeoConfig {
  apiKey?: string;
  gcpProject?: string;
  gcpLocation?: string;
  model: string;
}

async function resolveVeoConfig(): Promise<VeoConfig> {
  const cfg = await readUserConfig();
  return {
    apiKey:
      (cfg as any).veo?.apiKey ||
      cfg.gemini?.apiKey ||
      cfg.ai?.apiKey ||
      process.env.GEMINI_API_KEY ||
      "",
    gcpProject:
      (cfg as any).veo?.gcpProject ||
      process.env.GCP_PROJECT ||
      "",
    gcpLocation:
      (cfg as any).veo?.gcpLocation ||
      process.env.GCP_LOCATION ||
      "us-central1",
    model:
      (cfg as any).veo?.model ||
      process.env.VEO_MODEL ||
      "veo-2.0-generate-001",
  };
}

function buildGoogleGenAI(cfg: VeoConfig): GoogleGenAI {
  if (cfg.gcpProject) {
    // Vertex AI mode: uses Application Default Credentials or service account
    return new GoogleGenAI({
      vertexai: true,
      project: cfg.gcpProject,
      location: cfg.gcpLocation ?? "us-central1",
    });
  }
  if (!cfg.apiKey) {
    throw new Error(
      "Veo 2 requires either GCP_PROJECT (Vertex AI) or a Gemini API key with Veo access. " +
      "Add gemini.apiKey to user.config.json or set GEMINI_API_KEY in .env.local.",
    );
  }
  // AI Studio mode: uses API key (requires Veo 2 access enabled)
  return new GoogleGenAI({ apiKey: cfg.apiKey });
}

const POLL_INTERVAL_MS = 10_000;
const MAX_POLL_ATTEMPTS = 36; // 6 minutes max

export async function generateMarketingVideo(
  req: VeoVideoRequest,
): Promise<VeoVideoResult> {
  const cfg = await resolveVeoConfig();
  const ai = buildGoogleGenAI(cfg);

  let operation = await ai.models.generateVideos({
    model: cfg.model,
    prompt: req.prompt,
    config: {
      numberOfVideos: req.numberOfVideos ?? 1,
      durationSeconds: req.durationSeconds ?? 8,
      aspectRatio: req.aspectRatio ?? "16:9",
      ...(req.negativePrompt ? { negativePrompt: req.negativePrompt } : {}),
    },
  });

  let attempts = 0;
  while (!operation.done) {
    if (attempts >= MAX_POLL_ATTEMPTS) {
      throw new Error("Veo 2 video generation timed out after 6 minutes.");
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    operation = await ai.operations.getVideosOperation({ operation });
    attempts++;
  }

  const generatedVideos = operation.response?.generatedVideos ?? [];
  if (generatedVideos.length === 0) {
    throw new Error("Veo 2 returned no videos. The prompt may have been filtered.");
  }

  return {
    videos: generatedVideos.map((gv: any) => ({
      uri: gv.video?.uri ?? "",
      mimeType: gv.video?.mimeType ?? "video/mp4",
      durationSeconds: req.durationSeconds ?? 8,
    })),
    model: cfg.model,
    operationName: (operation as any).name ?? "",
  };
}
