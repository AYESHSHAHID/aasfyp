"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// ── Types ────────────────────────────────────────────────────────────────────

type ConnectorStatus = { name: string; status: string; message: string };

type Message = {
  role: "user" | "jarvis";
  text: string;
  toolCalls?: { name: string; args: unknown }[];
};

type JarvisResponse = {
  transcript?: string;
  answer: string;
  agentLog?: unknown[];
  toolCalls?: { name: string; args: unknown }[];
  audioBase64?: string | null;
};

// ── Social app SVG icons ─────────────────────────────────────────────────────

function IconInstagram() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
      <rect x="2" y="2" width="20" height="20" rx="6" fill="#E1306C" />
      <circle cx="12" cy="12" r="4.5" stroke="white" strokeWidth="1.8" fill="none" />
      <circle cx="17.5" cy="6.5" r="1.2" fill="white" />
    </svg>
  );
}

function IconWhatsApp() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5">
      <rect width="24" height="24" rx="6" fill="#25D366" />
      <path
        d="M12 4.5A7.5 7.5 0 0 0 5.5 16l-1 3.5 3.6-1A7.5 7.5 0 1 0 12 4.5zm0 13.5a6 6 0 0 1-3.1-.87l-.22-.13-2.14.63.57-2.1-.14-.23A6 6 0 1 1 12 18zm3.3-4.5c-.18-.09-1.07-.53-1.23-.59-.17-.06-.29-.09-.41.09s-.47.59-.58.71c-.1.12-.21.14-.39.05a4.9 4.9 0 0 1-1.44-.89 5.4 5.4 0 0 1-1-1.24c-.1-.18-.01-.28.08-.37.08-.08.18-.21.27-.32.09-.11.12-.18.18-.3.06-.12.03-.23-.01-.32-.05-.09-.41-1-.57-1.37-.15-.36-.3-.31-.41-.31h-.35c-.12 0-.32.04-.48.23-.17.18-.64.63-.64 1.53s.65 1.78.74 1.9c.09.12 1.28 1.95 3.1 2.74.43.19.77.3 1.03.38.43.14.83.12 1.14.07.35-.05 1.07-.44 1.22-.86.15-.42.15-.78.1-.86-.04-.08-.16-.12-.34-.21z"
        fill="white"
      />
    </svg>
  );
}

function IconLinkedIn() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5">
      <rect width="24" height="24" rx="6" fill="#0A66C2" />
      <path d="M7.2 10H5V19h2.2V10zm-1.1-3a1.3 1.3 0 1 0 0 2.6A1.3 1.3 0 0 0 6.1 7zM19 13.8c0-2.3-1.1-4-3.3-4-1 0-1.9.5-2.4 1.4V10H11V19h2.3v-4.7c0-1.1.5-2.1 1.7-2.1 1.1 0 1.7.9 1.7 2V19H19v-5.2z" fill="white" />
    </svg>
  );
}

function IconX() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5">
      <rect width="24" height="24" rx="6" fill="#000" />
      <path d="M13.4 11.1 18 6h-1.1l-4 4.5L9.5 6H6l4.8 7-4.8 5h1.1l4.2-4.7 3.3 4.7H18l-4.6-7z" fill="white" />
    </svg>
  );
}

// ── Mic icon ─────────────────────────────────────────────────────────────────

function MicIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0M12 19v3M9 22h6" />
      {active && <circle cx="12" cy="8" r="2" fill="currentColor" strokeWidth={0} className="animate-pulse" />}
    </svg>
  );
}

// ── Send icon ────────────────────────────────────────────────────────────────

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
    </svg>
  );
}

// ── Spinner ──────────────────────────────────────────────────────────────────

function Spinner() {
  return (
    <div className="flex items-center gap-1.5 px-1">
      <span className="w-1.5 h-1.5 rounded-full bg-[#5b43ae]/40 animate-bounce [animation-delay:0ms]" />
      <span className="w-1.5 h-1.5 rounded-full bg-[#5b43ae]/40 animate-bounce [animation-delay:150ms]" />
      <span className="w-1.5 h-1.5 rounded-full bg-[#5b43ae]/40 animate-bounce [animation-delay:300ms]" />
    </div>
  );
}

// ── Social orbit positions (fanning left of trigger) ────────────────────────

const SOCIAL_ICONS = [
  { label: "Instagram", Icon: IconInstagram, angle: -130, dist: 68 },
  { label: "WhatsApp",  Icon: IconWhatsApp,  angle: -90,  dist: 72 },
  { label: "LinkedIn",  Icon: IconLinkedIn,  angle: -50,  dist: 68 },
  { label: "X",         Icon: IconX,         angle: -170, dist: 64 },
];

// ── Main component ───────────────────────────────────────────────────────────

export default function JarvisPanel() {
  const [open, setOpen]               = useState(false);
  const [recording, setRecording]     = useState(false);
  const [loading, setLoading]         = useState(false);
  const [messages, setMessages]       = useState<Message[]>([]);
  const [textInput, setTextInput]     = useState("");
  const [connectors, setConnectors]   = useState<ConnectorStatus[]>([]);
  const [connectorsReady, setConnectorsReady] = useState(false);
  const [showIcons, setShowIcons]     = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef        = useRef<Blob[]>([]);
  const audioRef         = useRef<HTMLAudioElement | null>(null);
  const scrollRef        = useRef<HTMLDivElement | null>(null);
  const inputRef         = useRef<HTMLInputElement | null>(null);

  // Fan-out icons with a small delay after mount so the CSS transition fires
  useEffect(() => { const t = setTimeout(() => setShowIcons(true), 50); return () => clearTimeout(t); }, []);

  // Auto-scroll messages
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, loading]);

  // Load connectors once
  useEffect(() => {
    if (open && !connectorsReady) {
      fetch("/api/integrations/test")
        .then((r) => r.json())
        .then((j) => { if (j.data?.connectors) setConnectors(j.data.connectors); })
        .finally(() => setConnectorsReady(true));
    }
  }, [open, connectorsReady]);

  // TTS playback
  const playAudio = useCallback((base64: string) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
    if (audioRef.current) { audioRef.current.src = url; void audioRef.current.play(); }
  }, []);

  // Send to Jarvis API
  const sendToJarvis = useCallback(async (audioBlob?: Blob, textOverride?: string) => {
    setLoading(true);
    try {
      let res: Response;
      const textVal = textOverride ?? textInput;

      if (audioBlob) {
        const form = new FormData();
        form.append("audio", audioBlob, "recording.wav");
        res = await fetch("/api/voice/jarvis", { method: "POST", body: form });
      } else {
        setMessages((m) => [...m, { role: "user", text: textVal }]);
        res = await fetch("/api/voice/jarvis", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: textVal }),
        });
      }

      if (!res.ok) {
        const e = await res.json().catch(() => ({ error: "Network error" }));
        setMessages((m) => [...m, { role: "jarvis", text: e.error ?? "Something went wrong." }]);
        return;
      }

      const j = (await res.json()) as { data: JarvisResponse };
      const { transcript, answer, toolCalls, audioBase64 } = j.data;
      if (audioBlob && transcript) setMessages((m) => [...m, { role: "user", text: transcript }]);
      setMessages((m) => [...m, { role: "jarvis", text: answer, toolCalls }]);
      if (audioBase64) playAudio(audioBase64);
    } catch {
      setMessages((m) => [...m, { role: "jarvis", text: "Could not reach the assistant. Please try again." }]);
    } finally {
      setLoading(false);
      setTextInput("");
      inputRef.current?.focus();
    }
  }, [textInput, playAudio]);

  // Mic controls
  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });
      chunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        void sendToJarvis(new Blob(chunksRef.current, { type: "audio/webm" }));
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
    } catch { alert("Microphone access denied."); }
  }, [sendToJarvis]);

  const stopRecording = useCallback(() => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  }, []);

  const handleMic   = useCallback(() => recording ? stopRecording() : void startRecording(), [recording, startRecording, stopRecording]);
  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || loading) return;
    void sendToJarvis(undefined, textInput.trim());
  }, [textInput, loading, sendToJarvis]);

  // Status dot color
  const dot = (s: string) => s === "ok" ? "bg-green-500" : s === "warn" ? "bg-amber-400" : "bg-red-500";

  return (
    <>
      {/* hidden audio */}
      <audio ref={audioRef} className="hidden" />

      {/* ── Social orbit icons ──────────────────────────────── */}
      <div className="fixed bottom-6 right-6 z-50 pointer-events-none">
        {SOCIAL_ICONS.map(({ label, Icon, angle, dist }) => {
          const rad = (angle * Math.PI) / 180;
          const x   = Math.cos(rad) * dist;
          const y   = Math.sin(rad) * dist;
          return (
            <div
              key={label}
              title={label}
              style={{
                position: "absolute",
                bottom: `calc(50% + ${-y - 28}px)`,
                right:  `calc(50% + ${-x - 28}px)`,
                transform: showIcons ? "scale(1) translateY(0)" : "scale(0) translateY(12px)",
                opacity: showIcons ? 1 : 0,
                transition: `transform 0.4s cubic-bezier(.34,1.56,.64,1), opacity 0.3s ease`,
                transitionDelay: showIcons ? `${SOCIAL_ICONS.findIndex((i) => i.label === label) * 60}ms` : "0ms",
              }}
              className="pointer-events-auto w-9 h-9 rounded-xl shadow-md flex items-center justify-center bg-white border border-gray-100 cursor-default hover:scale-110 transition-transform"
            >
              <Icon />
            </div>
          );
        })}
      </div>

      {/* ── Trigger button ──────────────────────────────────── */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Open assistant"
        className={[
          "fixed bottom-6 right-6 z-50",
          "flex h-14 w-14 items-center justify-center rounded-full",
          "bg-[#5b43ae] text-white shadow-lg",
          "transition-all duration-200 hover:bg-[#482896] active:scale-95",
          open ? "ring-4 ring-[#5b43ae]/30" : "",
        ].join(" ")}
      >
        {/* plain chat bubble — no AI aesthetic */}
        <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      </button>

      {/* ── Panel ───────────────────────────────────────────── */}
      {open && (
        <div
          className="fixed bottom-24 right-6 z-50 flex flex-col rounded-2xl shadow-2xl border border-purple-100 bg-white overflow-hidden"
          style={{ width: 380, maxWidth: "calc(100vw - 24px)", maxHeight: "calc(100vh - 120px)" }}
        >
          {/* Header — solid, no gradient */}
          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#22173e] text-white flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="relative w-8 h-8 rounded-xl bg-[#5b43ae] flex items-center justify-center text-xs font-black text-white select-none">
                J
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-green-400 border-2 border-[#22173e]" />
              </div>
              <div>
                <p className="text-sm font-bold leading-none tracking-wide">JARVIS</p>
                <p className="text-[10px] text-purple-300 leading-none mt-0.5 font-medium">Your personal assistant</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {/* connector dots */}
              {connectors.slice(0, 5).map((c) => (
                <span key={c.name} title={`${c.name}: ${c.message}`} className={`w-2 h-2 rounded-full ${dot(c.status)}`} />
              ))}
              <button
                onClick={() => setOpen(false)}
                className="ml-2 text-purple-300 hover:text-white transition-colors p-0.5"
              >
                <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Social strip — which integrations are live */}
          <div className="flex items-center gap-2 px-4 py-2.5 border-b border-purple-50 bg-purple-50/50 flex-shrink-0">
            <span className="text-[10px] font-semibold text-[#5b43ae]/60 uppercase tracking-widest mr-1">Connected</span>
            {[
              { label: "Instagram", Icon: IconInstagram, key: "instagram" },
              { label: "WhatsApp",  Icon: IconWhatsApp,  key: "whatsapp" },
              { label: "LinkedIn",  Icon: IconLinkedIn,  key: "linkedin" },
              { label: "X",         Icon: IconX,         key: "x" },
            ].map(({ label, Icon, key }) => {
              const c = connectors.find((x) => x.name === key);
              const live = c?.status === "ok";
              return (
                <div key={key} title={label} className={`relative ${live ? "opacity-100" : "opacity-30 grayscale"}`}>
                  <Icon />
                  {live && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-green-400 rounded-full border border-white" />}
                </div>
              );
            })}
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3 min-h-0">
            {messages.length === 0 && (
              <div className="text-center py-8 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-[#5b43ae] text-white flex items-center justify-center font-black text-lg mx-auto">J</div>
                <p className="text-xs font-semibold text-[#22173e]">Hey, I am JARVIS.</p>
                <p className="text-[11px] text-[#5b43ae]/60 max-w-[220px] mx-auto leading-relaxed">
                  Post on LinkedIn, check your calendar, send a WhatsApp — just ask.
                </p>
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={[
                  "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed",
                  msg.role === "user"
                    ? "bg-[#5b43ae] text-white rounded-br-sm"
                    : "bg-[#f5f3ff] text-[#22173e] border border-purple-100 rounded-bl-sm",
                ].join(" ")}>
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                  {msg.toolCalls && msg.toolCalls.length > 0 && (
                    <div className="mt-2 pt-1.5 border-t border-white/20 flex flex-wrap gap-1">
                      {msg.toolCalls.map((tc, j) => (
                        <span key={j} className="inline-flex items-center gap-1 text-[10px] font-mono bg-white/20 rounded px-1.5 py-0.5">
                          <svg viewBox="0 0 24 24" fill="none" className="w-2.5 h-2.5" stroke="currentColor" strokeWidth={2}>
                            <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3-3a1 1 0 0 0-1.4-1.4l-3 3-1.6-1.6a1 1 0 0 0-1 0zM5 17H3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l-5 5v5H5v2h2v2H5zM5 17v2a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V11l-4 4" strokeLinecap="round" />
                          </svg>
                          {tc.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-[#f5f3ff] border border-purple-100 rounded-2xl rounded-bl-sm px-4 py-3">
                  <Spinner />
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <div className="flex-shrink-0 border-t border-purple-100 p-3 bg-white">
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Ask anything…"
                disabled={loading || recording}
                className="flex-1 rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs text-[#22173e] placeholder:text-[#5b43ae]/40 focus:border-[#5b43ae] focus:outline-none focus:ring-2 focus:ring-[#5b43ae]/20 disabled:opacity-50 transition-all"
              />

              <button
                type="submit"
                disabled={loading || recording || !textInput.trim()}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#5b43ae] text-white hover:bg-[#482896] disabled:opacity-30 transition-colors flex-shrink-0"
              >
                <SendIcon />
              </button>

              {/* Mic — wiggle idle, glow on hover/active */}
              <button
                type="button"
                onClick={handleMic}
                disabled={loading}
                className={[
                  "group relative flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl transition-all",
                  "disabled:opacity-30",
                  recording
                    ? "bg-red-500 text-white animate-[wiggle_0.4s_ease-in-out_infinite]"
                    : "bg-[#22173e] text-white hover:bg-[#5b43ae] hover:shadow-[0_0_16px_4px_rgba(91,67,174,0.55)] active:shadow-[0_0_20px_6px_rgba(91,67,174,0.7)] animate-[wiggle_2s_ease-in-out_infinite]",
                ].join(" ")}
              >
                {/* glow ring on hover */}
                <span className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity ring-2 ring-[#5b43ae]/50" />
                <MicIcon active={recording} />
              </button>
            </form>

            <p className="text-[10px] text-[#5b43ae]/40 text-center mt-1.5 select-none">
              {recording ? "Listening… tap mic to send" : "Type a message or tap the mic"}
            </p>
          </div>
        </div>
      )}

      {/* wiggle keyframe */}
      <style>{`
        @keyframes wiggle {
          0%,100% { transform: rotate(-4deg) scale(1); }
          25%      { transform: rotate(4deg)  scale(1.05); }
          50%      { transform: rotate(-3deg) scale(1); }
          75%      { transform: rotate(3deg)  scale(1.03); }
        }
      `}</style>
    </>
  );
}
