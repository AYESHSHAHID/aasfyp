"use client";

import { useState, useEffect, useRef } from "react";
import { generateAIText } from "@/lib/ai-client";

interface SpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionErrorEvent {
  error: string;
}

interface WebSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: () => void;
  onresult: (event: SpeechRecognitionEvent) => void;
  onerror: (event: SpeechRecognitionErrorEvent) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => WebSpeechRecognition;
    webkitSpeechRecognition?: new () => WebSpeechRecognition;
  }
}

export default function VoiceStudio() {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [language, setLanguage] = useState<"en-US" | "ur-PK">("en-US");
  const [transcript, setTranscript] = useState("Standing by for voice directive. Tap mic or click a prompt.");
  const [lastAction, setLastAction] = useState("System idle. Voice input is ready.");
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const recognitionRef = useRef<WebSpeechRecognition | null>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);

  // Initialize Web Speech API & Synth on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      synthRef.current = window.speechSynthesis || null;

      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        setSpeechSupported(true);
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = language;

        recognition.onstart = () => {
          setIsListening(true);
          setTranscript(
            language === "ur-PK"
              ? "سن رہا ہے... (Urdu Speech Recognition Active)"
              : "Listening with browser speech recognition..."
          );
        };

        recognition.onresult = (event: SpeechRecognitionEvent) => {
          let currentText = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            currentText += event.results[i][0].transcript;
          }
          if (currentText) {
            setTranscript(`“${currentText}”`);
          }
          const isFinal = event.results[event.results.length - 1]?.isFinal;
          if (isFinal && currentText) {
            processVoiceCommand(currentText);
          }
        };

        recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
          setIsListening(false);
          setTranscript(`Speech recognition error: ${event.error}. Check browser microphone permission.`);
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
      }
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (synthRef.current) {
        synthRef.current.cancel();
      }
    };
  }, [language]);

  // Text-To-Speech Synthesizer
  const speakResponse = (text: string) => {
    if (typeof window === "undefined" || !synthRef.current) return;
    try {
      synthRef.current.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language;
      utterance.rate = 1.05;
      utterance.pitch = 1.0;

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      synthRef.current.speak(utterance);
    } catch (e) {
      console.warn("TTS error:", e);
      setIsSpeaking(false);
    }
  };

  const processVoiceCommand = async (commandText: string) => {
    setIsProcessing(true);
    setLastAction("Generating an assistant response. No external action has been executed.");
    try {
      const response = await generateAIText(
        `You are a careful executive assistant. Respond in ${language === "ur-PK" ? "Urdu" : "English"}. Do not invent facts, claim access to private metrics or systems, or say that you performed actions. If the user asks to schedule, publish, send, delete, or change anything, explain that this voice interface can help prepare a request but the corresponding authenticated workflow must be used to execute it.\n\nUser said: ${commandText}`,
      );
      setLastAction("Assistant response ready. No external action was executed.");
      speakResponse(response);
    } catch (error) {
      setLastAction(error instanceof Error ? error.message : "AI response failed.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleMicClick = () => {
    if (isListening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsListening(false);
      setTranscript("Voice capture stopped.");
    } else {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.lang = language;
          recognitionRef.current.start();
        } catch {
          setTranscript("Could not start microphone capture. Check the browser permission and try again.");
        }
      } else {
        setTranscript("Speech recognition is unavailable in this browser. Use one of the text prompts below.");
      }
    }
  };

  const handlePromptClick = (prompt: string) => {
    setTranscript(`“${prompt}”`);
    void processVoiceCommand(prompt);
  };

  const quickPrompts = [
    "Summarize Q3 Sales & ROI Metrics",
    "Schedule Strategy Sync for 2 PM Tomorrow",
    "Generate Social Posts for LinkedIn",
    "Check Security Logs & Compliance",
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <span className="material-symbols-outlined text-[#00e3fd] text-[32px] ai-pulse">
              graphic_eq
            </span>
            Jarvis Voice AI Studio
          </h1>
          <p className="text-xs text-[#c7c4d8]">
            Browser speech input • Provider-backed AI responses • No unconfirmed external actions
          </p>
        </div>

        {/* Language & Stream Badge */}
        <div className="flex items-center gap-3">
          {/* Language Mode Toggle */}
          <div className="flex items-center bg-[#1b1b24] p-1 rounded-xl border border-white/10 text-xs">
            <button
              onClick={() => setLanguage("en-US")}
              className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                language === "en-US"
                  ? "bg-[#8781ff] text-[#100069]"
                  : "text-[#c7c4d8] hover:text-white"
              }`}
            >
              English
            </button>
            <button
              onClick={() => setLanguage("ur-PK")}
              className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                language === "ur-PK"
                  ? "bg-[#8781ff] text-[#100069]"
                  : "text-[#c7c4d8] hover:text-white"
              }`}
            >
              Urdu (اردو)
            </button>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#00e3fd]/10 border border-[#00e3fd]/30">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                isSpeaking
                  ? "bg-[#c4c0ff] animate-ping"
                  : isListening
                  ? "bg-[#ffb4ab] animate-pulse"
                  : "bg-[#00e3fd]"
              }`}
            ></span>
            <span className="text-[#00e3fd] text-xs font-semibold uppercase tracking-wider">
              {isSpeaking ? "Speaking" : isListening ? "Listening" : "Ready"}
            </span>
          </div>
        </div>
      </div>

      {/* Main Tactical HUD Container */}
      <div className="relative min-h-[500px] rounded-3xl overflow-hidden glass-panel p-8 flex items-center justify-center border border-white/15">
        {/* Ambient Ring Layers */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
          <div
            className={`mic-ring ${
              isListening ? "border-[#ffb4ab]/40 animate-ping" : "border-[#00e3fd]/20"
            }`}
          ></div>
          <div
            className={`mic-ring ${
              isListening ? "border-[#ffb4ab]/30" : "border-[#8781ff]/20"
            }`}
          ></div>
          <div className="mic-ring border-white/10"></div>
        </div>

        {/* Central HUD Content */}
        <div className="relative z-10 flex flex-col items-center justify-center text-center max-w-lg w-full">
          {/* Main Mic Button */}
          <button
            onClick={handleMicClick}
            aria-label="Toggle voice input"
            className={`w-28 h-28 rounded-full flex items-center justify-center transition-all duration-500 shadow-2xl relative group ${
              isListening
                ? "bg-[#ffb4ab] text-[#690005] shadow-[0_0_60px_rgba(255,180,171,0.8)] scale-110"
                : isSpeaking
                ? "bg-[#00e3fd] text-[#06141a] shadow-[0_0_50px_rgba(0,227,253,0.7)] animate-pulse"
                : "bg-gradient-to-tr from-[#8781ff] to-[#00e3fd] text-[#100069] shadow-[0_0_40px_rgba(135,129,255,0.5)] hover:scale-105"
            }`}
          >
            <span className="material-symbols-outlined text-[48px] transition-transform duration-300 group-hover:scale-110">
              {isListening ? "graphic_eq" : isSpeaking ? "volume_up" : "mic"}
            </span>
          </button>

          {/* Status Label */}
          <div className="mt-6">
            <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#c4c0ff] bg-[#1b1b24]/80 px-4 py-1.5 rounded-full border border-white/10">
              {isListening
                ? "LISTENING..."
                : isProcessing
                ? "GENERATING RESPONSE..."
                : isSpeaking
                ? "SPEAKING DIRECTIVE..."
                : "TAP MIC TO SPEAK"}
            </span>
          </div>

          {/* Dynamic Audio Waveform Animation */}
          <div className="flex items-center gap-1.5 h-10 mt-6">
            {[14, 28, 42, 22, 38, 18, 34, 26, 44, 20, 32, 16].map((h, i) => (
              <div
                key={i}
                className={`w-1 rounded-full transition-all duration-150 ${
                  isListening
                    ? "bg-[#ffb4ab] animate-pulse"
                    : isSpeaking
                    ? "bg-[#00e3fd] animate-bounce"
                    : "bg-white/20"
                }`}
                style={{
                  height: isListening || isSpeaking ? `${h}px` : "8px",
                }}
              ></div>
            ))}
          </div>

          {/* Live Transcript Stream Card */}
          <div className="mt-6 bg-[#0e0d16]/70 backdrop-blur-md p-4 rounded-2xl border border-white/10 w-full text-left">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#00e3fd] text-[16px]">
                  subtitles
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#c7c4d8]">
                  Real-time Transcript Stream
                </span>
              </div>
              <span className="text-[10px] text-[#c4c0ff] uppercase font-mono">
                {language === "ur-PK" ? "Urdu Mode" : "English Mode"}
              </span>
            </div>
            <p className="text-xs text-white font-mono leading-relaxed italic">{transcript}</p>
          </div>
        </div>

        {/* Left Floating Overlay Card */}
        <div className="absolute left-8 top-12 max-w-[260px] hidden lg:block hud-overlay bg-[#13121b]/80 backdrop-blur-xl p-4 rounded-2xl border border-white/15 shadow-xl">
          <div className="flex items-center gap-2 mb-2">
            <span className="material-symbols-outlined text-[#8781ff] text-[18px]">psychology</span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#c4c0ff]">
              Executive Briefing Core
            </span>
          </div>
          <p className="text-xs text-[#c7c4d8] leading-relaxed">
            Voice requests are processed as assistant prompts only. No private calendar, transcript, or analytics data is automatically indexed here.
          </p>
        </div>

        {/* Right Floating Overlay Card */}
        <div className="absolute right-8 bottom-12 max-w-[260px] hidden lg:block hud-overlay bg-[#13121b]/80 backdrop-blur-xl p-4 rounded-2xl border border-white/15 shadow-xl">
          <div className="flex items-center gap-2 mb-2">
            <span className="material-symbols-outlined text-[#00e3fd] text-[18px]">
              check_circle
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#00e3fd]">
              Last Autonomous Action
            </span>
          </div>
          <p className="text-xs text-white leading-relaxed">{lastAction}</p>
        </div>
      </div>

      {/* Suggested Voice Commands & Engine Specs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Quick Voice Commands */}
        <div className="glass-panel p-6 md:col-span-2 space-y-3">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-[#c4c0ff]">electric_bolt</span>
            Suggested Executive Voice Prompts
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {quickPrompts.map((prompt, idx) => (
              <button
                key={idx}
                onClick={() => handlePromptClick(prompt)}
                className="text-left p-3 rounded-xl bg-[#1b1b24]/50 border border-white/10 hover:bg-[#8781ff]/15 hover:border-[#8781ff]/40 text-xs text-[#e4e1ee] font-medium transition-all flex items-center justify-between group"
              >
                <span>{prompt}</span>
                <span className="material-symbols-outlined text-[16px] text-[#c7c4d8] group-hover:text-[#c4c0ff] transition-colors">
                  play_arrow
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Real-time System Performance Panel */}
        <div className="glass-panel p-6 flex flex-col justify-between">
          <h2 className="text-base font-bold text-white mb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#00e3fd]">tune</span>
            Audio Engine Specs
          </h2>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between items-center py-1 border-b border-white/5">
              <span className="text-[#c7c4d8]">Speech input</span>
              <span className="font-mono text-[#00e3fd] font-semibold">{speechSupported ? "Browser API" : "Unavailable"}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-white/5">
              <span className="text-[#c7c4d8]">Speech output</span>
              <span className="font-mono text-white font-semibold">Browser synthesis</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-white/5">
              <span className="text-[#c7c4d8]">AI response</span>
              <span className="font-mono text-[#c4c0ff] font-semibold">Gemini API</span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-[#c7c4d8]">Safety Confirmation</span>
              <span className="font-mono text-[#00e3fd] font-semibold">No direct execution</span>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
