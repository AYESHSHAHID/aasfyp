"use client";

import { useState } from "react";
import {
  Film,
  Sparkles,
  Play,
  Download,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Zap,
  Eye,
  TrendingUp,
  Star,
  Globe,
  Mic2,
} from "lucide-react";

interface VideoStyle {
  id: string;
  label: string;
  description: string;
  icon: React.ElementType;
  promptTemplate: string;
  aspectRatio: "9:16" | "16:9" | "1:1";
  duration: 5 | 8 | 10;
  color: string;
  tag?: string;
}

const VIDEO_STYLES: VideoStyle[] = [
  {
    id: "viral-reel",
    label: "Viral Reel",
    description: "Fast cuts, bold text, trending hooks",
    icon: TrendingUp,
    promptTemplate:
      "Vertical short-form viral reel for {brand}. Bold dynamic text overlays, fast energetic cuts, trending Pakistani aesthetic. Hook: {message}. Call to action: {cta}. High-energy music vibes, bright saturated colors, Gen-Z style.",
    aspectRatio: "9:16",
    duration: 8,
    color: "from-pink-500/20 to-purple-600/20",
    tag: "Most Popular",
  },
  {
    id: "cinematic",
    label: "Cinematic",
    description: "Premium film look, dramatic lighting",
    icon: Film,
    promptTemplate:
      "Cinematic advertisement for {brand}. Dramatic golden hour lighting, slow motion product shots, luxury feel. Message: {message}. Call to action: {cta}. Film grain, anamorphic lens flare, professional color grade.",
    aspectRatio: "16:9",
    duration: 10,
    color: "from-amber-500/20 to-orange-600/20",
    tag: "Premium",
  },
  {
    id: "corporate",
    label: "Corporate Clean",
    description: "Professional, polished, trustworthy",
    icon: Star,
    promptTemplate:
      "Professional corporate video for {brand}. Clean modern office environment, confident professional people, polished presentation. Key message: {message}. Call to action: {cta}. Smooth transitions, blue and white color palette.",
    aspectRatio: "16:9",
    duration: 8,
    color: "from-blue-500/20 to-cyan-600/20",
  },
  {
    id: "aesthetic",
    label: "Aesthetic Soft",
    description: "Dreamy, pastel, lifestyle feel",
    icon: Eye,
    promptTemplate:
      "Soft aesthetic lifestyle video for {brand}. Pastel colors, dreamy bokeh, minimal and beautiful. Mood: {message}. Call to action: {cta}. Slow peaceful movement, natural light, Pinterest-worthy visuals.",
    aspectRatio: "9:16",
    duration: 8,
    color: "from-rose-400/20 to-pink-500/20",
  },
  {
    id: "energetic",
    label: "High Energy",
    description: "Action-packed, bold, exciting",
    icon: Zap,
    promptTemplate:
      "High energy action-packed video for {brand}. Dynamic motion, bold typography, explosive visual effects. Message: {message}. Call to action: {cta}. Neon accents, rapid transitions, powerful and exciting.",
    aspectRatio: "9:16",
    duration: 5,
    color: "from-yellow-400/20 to-orange-500/20",
    tag: "Fast",
  },
  {
    id: "voiceover",
    label: "Story / Voiceover",
    description: "Narrative style, emotional storytelling",
    icon: Mic2,
    promptTemplate:
      "Emotional story-driven video for {brand}. Warm visual narrative, authentic human moments, emotional connection. Story: {message}. Call to action: {cta}. Soft warm color grade, documentary feel, inspiring.",
    aspectRatio: "16:9",
    duration: 10,
    color: "from-green-500/20 to-teal-600/20",
  },
  {
    id: "global",
    label: "International",
    description: "World-class, modern, cosmopolitan",
    icon: Globe,
    promptTemplate:
      "International premium brand video for {brand}. World-class production quality, diverse beautiful locations, modern cosmopolitan feel. Message: {message}. Call to action: {cta}. Ultra HD quality, sophisticated palette.",
    aspectRatio: "16:9",
    duration: 10,
    color: "from-violet-500/20 to-purple-700/20",
  },
  {
    id: "product",
    label: "Product Showcase",
    description: "Close-ups, details, features highlighted",
    icon: Play,
    promptTemplate:
      "Premium product showcase video for {brand}. Studio lighting product close-ups, rotating 360 view, highlight key features. Product/message: {message}. Call to action: {cta}. Clean white/dark background, macro details, luxury presentation.",
    aspectRatio: "1:1",
    duration: 8,
    color: "from-slate-400/20 to-gray-600/20",
  },
];

type Status = "idle" | "generating" | "done" | "error";

export default function VideoStudioView() {
  const [selectedStyle, setSelectedStyle] = useState<VideoStyle | null>(null);
  const [brand, setBrand] = useState("");
  const [message, setMessage] = useState("");
  const [cta, setCta] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);

  const buildPrompt = (style: VideoStyle) =>
    style.promptTemplate
      .replace("{brand}", brand || "our brand")
      .replace("{message}", message || "amazing product")
      .replace("{cta}", cta || "Learn more");

  const generate = async () => {
    if (!selectedStyle || !brand || !message) return;
    setStatus("generating");
    setError(null);
    setVideoUri(null);
    setElapsed(0);

    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);

    try {
      const res = await fetch("/api/ai/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: buildPrompt(selectedStyle),
          durationSeconds: selectedStyle.duration,
          aspectRatio: selectedStyle.aspectRatio,
          negativePrompt: "blurry, low quality, text errors, watermark",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Generation failed");
      const uri = json.data?.videos?.[0]?.uri;
      if (!uri) throw new Error("No video returned");
      setVideoUri(uri);
      setStatus("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setStatus("error");
    } finally {
      clearInterval(timer);
    }
  };

  const canGenerate = selectedStyle && brand.trim() && message.trim() && status !== "generating";

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center">
          <Film className="w-5 h-5 text-purple-400" />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-white/90 tracking-tight">Video Studio</h1>
          <p className="text-xs text-white/40">Choose a style — AI does the editing</p>
        </div>
      </div>

      {/* Style Picker */}
      <div>
        <p className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-3">Choose style</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {VIDEO_STYLES.map((style) => {
            const Icon = style.icon;
            const isSelected = selectedStyle?.id === style.id;
            return (
              <button
                key={style.id}
                onClick={() => setSelectedStyle(style)}
                className={`relative text-left p-4 rounded-2xl border transition-all duration-200 ${
                  isSelected
                    ? "border-purple-500/60 bg-purple-600/15 shadow-lg shadow-purple-900/20"
                    : "border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/[0.12]"
                }`}
              >
                {style.tag && (
                  <span className="absolute top-2.5 right-2.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-purple-500/30 text-purple-300 border border-purple-500/30">
                    {style.tag}
                  </span>
                )}
                <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${style.color} border border-white/10 flex items-center justify-center mb-3`}>
                  <Icon className="w-4 h-4 text-white/80" />
                </div>
                <p className="text-sm font-semibold text-white/80 leading-tight">{style.label}</p>
                <p className="text-[11px] text-white/40 mt-0.5 leading-snug">{style.description}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[10px] text-white/30">{style.aspectRatio}</span>
                  <span className="text-[10px] text-white/30">·</span>
                  <span className="text-[10px] text-white/30">{style.duration}s</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Form */}
      <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-5 space-y-4">
        <p className="text-xs font-semibold text-white/40 uppercase tracking-widest">Your content</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-white/50 mb-1.5 font-medium">Brand / Product name *</label>
            <input
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="e.g. Zara Pakistan, FoodPanda"
              className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white/80 placeholder-white/20 focus:outline-none focus:border-purple-500/50 focus:bg-white/[0.06] transition-all"
            />
          </div>
          <div>
            <label className="block text-xs text-white/50 mb-1.5 font-medium">Key message *</label>
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g. 50% off winter collection"
              className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white/80 placeholder-white/20 focus:outline-none focus:border-purple-500/50 focus:bg-white/[0.06] transition-all"
            />
          </div>
          <div>
            <label className="block text-xs text-white/50 mb-1.5 font-medium">Call to action</label>
            <input
              value={cta}
              onChange={(e) => setCta(e.target.value)}
              placeholder="e.g. Shop now, Link in bio"
              className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white/80 placeholder-white/20 focus:outline-none focus:border-purple-500/50 focus:bg-white/[0.06] transition-all"
            />
          </div>
        </div>

        {/* Prompt preview */}
        {selectedStyle && brand && message && (
          <div className="bg-white/[0.02] border border-white/[0.05] rounded-xl p-3">
            <p className="text-[10px] text-white/30 uppercase tracking-widest mb-1.5">AI prompt preview</p>
            <p className="text-xs text-white/50 leading-relaxed">{buildPrompt(selectedStyle)}</p>
          </div>
        )}

        <button
          onClick={generate}
          disabled={!canGenerate}
          className={`flex items-center gap-2.5 px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
            canGenerate
              ? "bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-900/30"
              : "bg-white/[0.05] text-white/20 cursor-not-allowed"
          }`}
        >
          {status === "generating" ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Generating… {elapsed}s
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Generate video
            </>
          )}
        </button>
      </div>

      {/* Generating state */}
      {status === "generating" && (
        <div className="bg-purple-600/10 border border-purple-500/20 rounded-2xl p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center mx-auto">
            <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
          </div>
          <p className="text-sm font-semibold text-purple-300">AI is creating your video…</p>
          <p className="text-xs text-white/40">
            {selectedStyle?.label} style · {selectedStyle?.duration}s · {selectedStyle?.aspectRatio}
          </p>
          <p className="text-xs text-white/30">Usually takes 2–4 minutes with Veo 2</p>
          <div className="w-full bg-white/[0.05] rounded-full h-1.5 mt-2">
            <div
              className="bg-purple-500 h-1.5 rounded-full transition-all duration-1000"
              style={{ width: `${Math.min((elapsed / 180) * 100, 95)}%` }}
            />
          </div>
        </div>
      )}

      {/* Error */}
      {status === "error" && error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-5 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-300">Generation failed</p>
            <p className="text-xs text-white/50 mt-1">{error}</p>
          </div>
        </div>
      )}

      {/* Result */}
      {status === "done" && videoUri && (
        <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-400" />
            <p className="text-sm font-semibold text-white/80">Video ready!</p>
          </div>
          <video
            src={videoUri}
            controls
            className="w-full rounded-xl bg-black/40"
            style={{ maxHeight: "480px" }}
          />
          <div className="flex gap-3">
            <a
              href={videoUri}
              download="aas-video.mp4"
              className="flex items-center gap-2 px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold rounded-xl transition-all"
            >
              <Download className="w-4 h-4" />
              Download
            </a>
            <button
              onClick={() => {
                setStatus("idle");
                setVideoUri(null);
              }}
              className="flex items-center gap-2 px-4 py-2.5 bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] text-white/60 text-sm font-semibold rounded-xl transition-all"
            >
              <Sparkles className="w-4 h-4" />
              Generate another
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
