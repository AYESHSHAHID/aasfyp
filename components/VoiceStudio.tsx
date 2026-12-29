"use client";

// shortcut: browser speech types not available in all TS/Turbopack envs; upgrade with @types/dom-speech-recognition
// eslint-disable-next-line no-var
declare var SpeechRecognition: any;
type SpeechRecognition = any;
type SpeechRecognitionErrorEvent = any;
type SpeechRecognitionEvent = any;

import { useState, useEffect, useRef, useCallback } from "react";
import { generateAIText } from "@/lib/ai-client";
import { executeAgentIntent } from "@/lib/orchestrator-client";
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  Instagram,
  Youtube,
  Twitter,
  Linkedin,
  Link2,
  Unlink2,
  Loader2,
  MessageSquare,
  Play,
  AlertCircle,
  CheckCircle2,
  X,
} from "lucide-react";


type ConnectedAccount = {
  id: string;
  provider: string;
  accountName: string;
  status: string;
};

const PLATFORMS = [
  { key: "instagram", label: "Instagram", Icon: Instagram, color: "text-pink-500", bg: "bg-pink-50", border: "border-pink-200" },
  { key: "youtube",   label: "YouTube",   Icon: Youtube,   color: "text-red-500",  bg: "bg-red-50",  border: "border-red-200"  },
  { key: "linkedin",  label: "LinkedIn",  Icon: Linkedin,  color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-200" },
  { key: "twitter",   label: "X (Twitter)", Icon: Twitter, color: "text-slate-800",bg: "bg-slate-100",border: "border-slate-200"},
];

const QUICK_PROMPTS = [
  "What's on my calendar today?",
  "Draft a LinkedIn post about AI productivity",
  "Show my pending social media posts",
  "Summarise this week's tasks",
];

export default function VoiceStudio() {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [language, setLanguage] = useState<"en-US" | "ur-PK">("en-US");

  const [transcript, setTranscript]   = useState("");
  const [response, setResponse]       = useState("");
  const [micError, setMicError]       = useState("");
  const [aiError, setAiError]         = useState("");
  const [textInput, setTextInput]     = useState("");

  // Social connectors
  const [connectedAccounts, setConnectedAccounts] = useState<Record<string, ConnectedAccount>>({});
  const [connectingModal, setConnectingModal]     = useState<string | null>(null);
  const [modalAccountName, setModalAccountName]   = useState("");
  const [modalApiKey, setModalApiKey]             = useState("");
  const [isSavingConnector, setIsSavingConnector] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef   = useRef<Blob[]>([]);
  const synthRef         = useRef<SpeechSynthesis | null>(null);
  const recognitionRef   = useRef<SpeechRecognition | null>(null);

  const loadIntegrations = useCallback(async () => {
    try {
      const res  = await fetch("/api/integrations");
      const json = await res.json().catch(() => null);
      if (res.ok && json?.data) {
        const map: Record<string, ConnectedAccount> = {};
        for (const item of json.data) map[item.provider] = item;
        setConnectedAccounts(map);
      }
    } catch { /* offline */ }
  }, []);

  useEffect(() => { void loadIntegrations(); }, [loadIntegrations]);

  useEffect(() => {
    if (typeof window !== "undefined") synthRef.current = window.speechSynthesis || null;
    return () => { synthRef.current?.cancel(); };
  }, []);

  const speakResponse = (text: string) => {
    if (!synthRef.current) return;
    synthRef.current.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang    = language;
    utt.rate    = 1.05;
    utt.pitch   = 1.0;
    utt.onstart = () => setIsSpeaking(true);
    utt.onend   = () => setIsSpeaking(false);
    utt.onerror = () => setIsSpeaking(false);
    synthRef.current.speak(utt);
  };

  const processCommand = async (command: string) => {
    setIsProcessing(true);
    setResponse("");
    setAiError("");
    try {
      const result = await executeAgentIntent(command);
      setResponse(result.answer ?? "Done.");
      speakResponse(result.answer ?? "Done.");
    } catch (primaryErr) {
      try {
        const fallback = await generateAIText(
          `You are JARVIS, an executive AI assistant. Respond helpfully and concisely.\n\nUser: ${command}`
        );
        setResponse(fallback);
        speakResponse(fallback);
      } catch (fallbackErr) {
        const fallbackMsg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
        const primaryMsg  = primaryErr  instanceof Error ? primaryErr.message  : String(primaryErr);
        const msg = fallbackMsg || primaryMsg;
        setAiError(
          (msg.toLowerCase().includes("gemini") || msg.includes("GEMINI_API_KEY"))
            ? "No AI key configured. Go to Settings → API Keys and add your Gemini key, or add GEMINI_API_KEY to .env.local."
            : msg
        );
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // ── Web Speech API fallback (when getUserMedia is blocked) ──────
  const startWithSpeechAPI = () => {
    const SR =
      (window as unknown as { webkitSpeechRecognition?: typeof SpeechRecognition }).webkitSpeechRecognition
      ?? (typeof SpeechRecognition !== "undefined" ? SpeechRecognition : null);
    if (!SR) {
      setMicError("Voice input not supported in this browser. Please use Chrome.");
      return;
    }
    const recognition = new SR();
    recognition.lang = language;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onstart = () => setIsListening(true);
    recognition.onend   = () => setIsListening(false);
    recognition.onerror = (e: SpeechRecognitionErrorEvent) => {
      setIsListening(false);
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setMicError(
          "Microphone blocked. Fix: Windows Settings → Privacy & Security → Microphone → turn ON 'Let desktop apps access microphone' and allow Chrome. Then reload this page."
        );
      } else if (e.error === "no-speech") {
        setMicError("No speech detected — speak louder or move closer to the mic.");
      } else {
        setMicError(`Mic error: ${e.error}. Try reloading and allowing mic access.`);
      }
    };
    recognition.onresult = (e: SpeechRecognitionEvent) => {
      const text = e.results[0]?.[0]?.transcript?.trim() ?? "";
      if (text) {
        setTranscript(text);
        void processCommand(text);
      } else {
        setMicError("No speech detected — try speaking louder.");
      }
    };
    try {
      recognition.start();
      console.log("[Voice] Web Speech API started");
    } catch (err) {
      setMicError(`Could not start voice: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const startRecording = async () => {
    if (isListening || isProcessing) return;
    setTranscript("");
    setResponse("");
    setMicError("");
    setAiError("");

    // Try MediaRecorder (better quality); fall back to Web Speech API if blocked
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      console.warn("[Voice] getUserMedia blocked, trying Web Speech API fallback:", err);
      startWithSpeechAPI();
      return;
    }

    audioChunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : "audio/webm";

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, { mimeType });
    } catch {
      recorder = new MediaRecorder(stream);
    }
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) audioChunksRef.current.push(e.data);
    };

    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      setIsListening(false);

      const rawMime = recorder.mimeType || "audio/webm";
      const blob = new Blob(audioChunksRef.current, { type: rawMime });
      console.log(`[Voice] recording stopped — blob size: ${blob.size} bytes, mime: ${rawMime}`);

      if (blob.size < 500) {
        setMicError("Recording too short — hold the button, speak, then release.");
        return;
      }

      setIsProcessing(true);
      try {
        const form = new FormData();
        form.append("audio", blob, "recording.webm");
        const res = await fetch("/api/voice/transcribe", { method: "POST", body: form });
        const json = await res.json().catch(() => null);
        console.log("[Voice] transcribe response:", res.status, json);

        if (!res.ok) {
          setMicError(json?.error ?? `Transcription failed (${res.status}).`);
          setIsProcessing(false);
          return;
        }
        const text: string = json?.data?.transcript ?? "";
        if (!text) {
          setMicError("No speech detected — try speaking louder or closer to the mic.");
          setIsProcessing(false);
          return;
        }
        setTranscript(text);
        await processCommand(text);
      } catch (err) {
        console.error("[Voice] transcribe error:", err);
        setMicError(`Error: ${err instanceof Error ? err.message : String(err)}`);
        setIsProcessing(false);
      }
    };

    recorder.start();
    setIsListening(true);
    console.log("[Voice] MediaRecorder started");
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    } else if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
  };

  const handleTextSend = () => {
    const cmd = textInput.trim();
    if (!cmd || isProcessing) return;
    setTranscript(cmd);
    setTextInput("");
    setMicError(""); // clear stale mic errors when user sends via text
    void processCommand(cmd);
  };

  const handleSaveConnector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectingModal || !modalAccountName.trim()) return;
    setIsSavingConnector(true);
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: connectingModal, accountName: modalAccountName.trim(), apiKey: modalApiKey.trim() }),
      });
      if (res.ok) {
        await loadIntegrations();
        setConnectingModal(null);
        setModalAccountName("");
        setModalApiKey("");
      }
    } finally {
      setIsSavingConnector(false);
    }
  };

  const handleDisconnect = async (id: string, provider: string) => {
    try {
      await fetch("/api/integrations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      await loadIntegrations();
    } catch (err) { console.error(err); }
    void provider;
  };

  const micState: "idle" | "listening" | "processing" | "speaking" =
    isListening ? "listening" : isProcessing ? "processing" : isSpeaking ? "speaking" : "idle";

  return (
    <div className="space-y-6 pb-16">

      {/* ── Page Header ────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e9e3f8]">
        <div>
          <h1 className="text-xl font-bold text-[#13092e]">Voice & Media Hub</h1>
          <p className="text-sm text-[#7c6fa0] mt-0.5">Ask anything by voice or text — post to social, check calendar, manage tasks.</p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#f4f1fb] rounded-xl border border-[#e9e3f8]">
          {(["en-US", "ur-PK"] as const).map((lang) => (
            <button
              key={lang}
              onClick={() => setLanguage(lang)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                language === lang
                  ? "bg-[#482896] text-white shadow-sm"
                  : "text-[#7c6fa0] hover:text-[#13092e]"
              }`}
            >
              {lang === "en-US" ? "English" : "اردو"}
            </button>
          ))}
        </div>
      </div>

      {/* ── Voice Interaction Panel ─────────────────────────────── */}
      <div className="bg-white border border-[#e9e3f8] rounded-2xl shadow-sm overflow-hidden">

        {/* Mic button area */}
        <div className="flex flex-col items-center justify-center gap-5 py-10 px-6 border-b border-[#f0ecfb]">
          {/* Mic button */}
          <div className="relative">
            {isListening && (
              <>
                <span className="absolute inset-0 rounded-full bg-rose-400/25 animate-ping" />
                <span className="absolute -inset-3 rounded-full border border-rose-300/50 animate-pulse" />
              </>
            )}
            {isSpeaking && (
              <span className="absolute inset-0 rounded-full bg-[#5b43ae]/20 animate-pulse" />
            )}
            <button
              aria-label={isListening ? "Stop recording" : "Hold to record"}
              onMouseDown={(e) => { e.preventDefault(); void startRecording(); }}
              onMouseUp={stopRecording}
              onTouchStart={(e) => { e.preventDefault(); void startRecording(); }}
              onTouchEnd={(e) => { e.preventDefault(); stopRecording(); }}
              disabled={isProcessing}
              className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all duration-300 shadow-md focus:outline-none focus:ring-4 focus:ring-[#482896]/30 ${
                micState === "listening"
                  ? "bg-rose-500 text-white shadow-rose-200"
                  : micState === "processing"
                  ? "bg-amber-400 text-white cursor-not-allowed shadow-amber-200"
                  : micState === "speaking"
                  ? "bg-[#5b43ae] text-white shadow-purple-200"
                  : "bg-[#482896] text-white hover:bg-[#3d1f82] hover:shadow-lg shadow-purple-100"
              }`}
            >
              {micState === "processing" ? (
                <Loader2 className="w-8 h-8 animate-spin" />
              ) : micState === "speaking" ? (
                <Volume2 className="w-8 h-8" />
              ) : micState === "listening" ? (
                <MicOff className="w-8 h-8" />
              ) : (
                <Mic className="w-8 h-8" />
              )}
            </button>
          </div>

          {/* Status label */}
          <p className={`text-sm font-medium ${
            micState === "listening"  ? "text-rose-600" :
            micState === "processing" ? "text-amber-600" :
            micState === "speaking"   ? "text-[#5b43ae]" :
            "text-[#7c6fa0]"
          }`}>
            {micState === "listening"  ? "Listening… tap to stop" :
             micState === "processing" ? "Processing your request…" :
             micState === "speaking"   ? "Speaking response…" :
             "Hold the button and speak — release to send"}
          </p>

          {/* Waveform bars (animated when active) */}
          <div className="flex items-end gap-1 h-8">
            {[5,10,7,14,9,16,8,13,6,11,15,7,10,5,12].map((h, i) => (
              <div
                key={i}
                className={`w-1 rounded-full transition-all duration-200 ${
                  micState === "listening"  ? "bg-rose-400" :
                  micState === "speaking"   ? "bg-[#5b43ae]" :
                  "bg-[#e9e3f8]"
                }`}
                style={{
                  height: (micState === "listening" || micState === "speaking")
                    ? `${h}px`
                    : "4px",
                  transitionDelay: `${i * 40}ms`,
                }}
              />
            ))}
          </div>
        </div>

        {/* Transcript & response */}
        <div className="p-5 space-y-4">

          {/* What you said */}
          {transcript && (
            <div className="flex gap-3">
              <div className="w-7 h-7 rounded-full bg-[#f4f1fb] flex items-center justify-center shrink-0 mt-0.5">
                <Mic className="w-3.5 h-3.5 text-[#482896]" />
              </div>
              <div className="flex-1 bg-[#f8f6fe] border border-[#e9e3f8] rounded-xl px-4 py-3 text-sm text-[#13092e]">
                {transcript}
              </div>
            </div>
          )}

          {/* AI response */}
          {response && (
            <div className="flex gap-3">
              <div className="w-7 h-7 rounded-full bg-[#482896] flex items-center justify-center shrink-0 mt-0.5">
                <MessageSquare className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="flex-1 bg-white border border-[#e9e3f8] rounded-xl px-4 py-3 text-sm text-[#13092e] leading-relaxed whitespace-pre-wrap">
                {response}
              </div>
            </div>
          )}

          {/* Mic error */}
          {micError && (
            <div className="flex gap-2 items-start p-3 rounded-xl bg-amber-50 border border-amber-200">
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700">{micError}</p>
            </div>
          )}

          {/* AI error */}
          {aiError && (
            <div className="flex gap-2 items-start p-3 rounded-xl bg-rose-50 border border-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <p className="text-xs text-rose-700">{aiError}</p>
            </div>
          )}

          {/* Text input */}
          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleTextSend(); }}
              placeholder="Or type a command…"
              disabled={isProcessing}
              className="flex-1 bg-[#f8f6fe] border border-[#e9e3f8] rounded-xl px-4 py-2.5 text-sm text-[#13092e] placeholder-[#b0a8c8] focus:outline-none focus:border-[#482896] focus:ring-2 focus:ring-[#482896]/15 transition-all"
            />
            <button
              onClick={handleTextSend}
              disabled={!textInput.trim() || isProcessing}
              className="px-4 py-2.5 rounded-xl bg-[#482896] hover:bg-[#3d1f82] text-white disabled:opacity-40 transition-all"
            >
              {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Quick prompts */}
        <div className="border-t border-[#f0ecfb] px-5 py-4">
          <p className="text-xs font-semibold text-[#7c6fa0] uppercase tracking-wide mb-2.5">Quick commands</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => { setTranscript(p); void processCommand(p); }}
                disabled={isProcessing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#e9e3f8] bg-[#f8f6fe] hover:border-[#482896]/40 hover:bg-[#f4f1fb] text-xs text-[#4a3570] font-medium transition-all disabled:opacity-50"
              >
                <Play className="w-3 h-3 text-[#482896]" />
                {p}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Social Platform Connectors ──────────────────────────── */}
      <div>
        <h2 className="text-sm font-bold text-[#13092e] mb-3">Connected Platforms</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PLATFORMS.map(({ key, label, Icon, color, bg, border }) => {
            const account = connectedAccounts[key];
            return (
              <div key={key} className={`bg-white border ${border} rounded-2xl p-4 flex flex-col gap-3`}>
                <div className="flex items-center justify-between">
                  <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center`}>
                    <Icon className={`w-5 h-5 ${color}`} />
                  </div>
                  {account ? (
                    <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" /> Connected
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-[#9e8ec5] bg-[#f4f1fb] px-2 py-0.5 rounded-full">
                      Not linked
                    </span>
                  )}
                </div>

                <div>
                  <p className="text-sm font-semibold text-[#13092e]">{label}</p>
                  <p className="text-xs text-[#9e8ec5] mt-0.5 truncate">
                    {account ? account.accountName : "No account linked"}
                  </p>
                </div>

                {account ? (
                  <button
                    onClick={() => void handleDisconnect(account.id, key)}
                    className="mt-auto flex items-center justify-center gap-1.5 w-full py-2 rounded-xl border border-[#e9e3f8] text-xs font-medium text-rose-500 hover:bg-rose-50 hover:border-rose-200 transition-all"
                  >
                    <Unlink2 className="w-3.5 h-3.5" /> Disconnect
                  </button>
                ) : (
                  <button
                    onClick={() => setConnectingModal(key)}
                    className="mt-auto flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-[#482896] hover:bg-[#3d1f82] text-white text-xs font-semibold transition-all"
                  >
                    <Link2 className="w-3.5 h-3.5" /> Connect
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Connect Account Modal ───────────────────────────────── */}
      {connectingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl border border-[#e9e3f8] p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-[#13092e] capitalize">
                Connect {connectingModal}
              </h3>
              <button onClick={() => setConnectingModal(null)} className="text-[#9e8ec5] hover:text-[#13092e] p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveConnector} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#4a3570] mb-1">Account handle / username</label>
                <input
                  type="text"
                  required
                  placeholder={connectingModal === "youtube" ? "Channel ID or handle" : "@username"}
                  value={modalAccountName}
                  onChange={(e) => setModalAccountName(e.target.value)}
                  className="w-full border border-[#e9e3f8] rounded-xl px-3.5 py-2.5 text-sm text-[#13092e] placeholder-[#c0b8d8] focus:outline-none focus:border-[#482896] focus:ring-2 focus:ring-[#482896]/15 transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4a3570] mb-1">API key / token (optional)</label>
                <input
                  type="password"
                  placeholder="OAuth token or webhook secret"
                  value={modalApiKey}
                  onChange={(e) => setModalApiKey(e.target.value)}
                  className="w-full border border-[#e9e3f8] rounded-xl px-3.5 py-2.5 text-sm text-[#13092e] placeholder-[#c0b8d8] focus:outline-none focus:border-[#482896] focus:ring-2 focus:ring-[#482896]/15 transition-all"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConnectingModal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-[#e9e3f8] text-sm font-semibold text-[#7c6fa0] hover:bg-[#f8f6fe] transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingConnector}
                  className="flex-1 py-2.5 rounded-xl bg-[#482896] hover:bg-[#3d1f82] text-white text-sm font-semibold transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {isSavingConnector ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</> : "Connect"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
