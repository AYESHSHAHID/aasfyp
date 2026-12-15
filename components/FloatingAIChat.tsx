"use client";

import { useState } from "react";
import { generateAIText } from "@/lib/ai-client";
import { executeAgentIntent } from "@/lib/orchestrator-client";
import { Sparkles, Send, X, Bot, User, Loader2, Cpu, Zap, CheckCircle2 } from "lucide-react";

type ChatMessage = {
  id: number;
  sender: "ai" | "user";
  text: string;
  time: string;
  toolsUsed?: string[];
  latencyMs?: number;
};

export default function FloatingAIChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [inputMessage, setInputMessage] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [agentMode, setAgentMode] = useState<"orchestrator" | "chat">("orchestrator");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: "ai",
      text: "Jarvis Autonomous Assistant ready. Swarm Orchestrator Mode active. I can create real tasks, schedule meetings, draft social campaigns, and query live database telemetry.",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  const handleSend = async () => {
    const prompt = inputMessage.trim();
    if (!prompt || isGenerating) return;

    const userMsg: ChatMessage = {
      id: Date.now(),
      sender: "user",
      text: prompt,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage("");
    setIsGenerating(true);

    try {
      if (agentMode === "orchestrator") {
        // Execute through autonomous multi-tool orchestrator layer
        const result = await executeAgentIntent(prompt);
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            sender: "ai",
            text: result.answer,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            toolsUsed: result.toolCalls.map((t) => t.toolName),
            latencyMs: result.durationMs,
          },
        ]);
      } else {
        // Simple chat generation
        const text = await generateAIText(
          `You are AAS, an autonomous executive AI assistant. Respond helpfully and concisely.\n\nUser request:\n${prompt}`
        );
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            sender: "ai",
            text,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
      }
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: "ai",
          text: error instanceof Error ? error.message : "AI request failed.",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 md:bottom-8 md:right-8 z-50 flex flex-col items-end gap-3 select-none">
      {/* Expandable Chat Drawer */}
      {isOpen && (
        <div className="w-80 sm:w-96 h-[520px] flex flex-col shadow-2xl shadow-purple-950/60 rounded-3xl overflow-hidden border border-white/15 bg-[#12082d] text-white animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header */}
          <div className="p-4 border-b border-white/10 flex justify-between items-center bg-[#1a0e3c] backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#5b43ae] flex items-center justify-center text-white shadow-md shadow-purple-950/40 font-bold text-xs">
                <Cpu className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display text-sm font-semibold text-white tracking-tight">Jarvis AI Copilot</h3>
                <p className="text-[10px] text-purple-200/70 font-medium flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Gemini Autonomous Swarm
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Agent Mode Toggle */}
              <button
                onClick={() => setAgentMode(agentMode === "orchestrator" ? "chat" : "orchestrator")}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all border ${
                  agentMode === "orchestrator"
                    ? "bg-[#5b43ae] text-white border-purple-400/50 shadow-sm"
                    : "bg-white/[0.05] text-purple-200/60 border-white/10 hover:text-white"
                }`}
                title="Toggle Autonomous Orchestrator Mode"
              >
                {agentMode === "orchestrator" ? "⚡ Swarm" : "💬 Chat"}
              </button>

              <button
                onClick={() => setIsOpen(false)}
                className="text-purple-200/60 hover:text-white p-1 rounded-lg hover:bg-white/[0.06] transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3.5 bg-[#12082d]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                {msg.sender === "ai" && (
                  <div className="w-7 h-7 rounded-full bg-[#5b43ae]/30 border border-purple-400/30 flex items-center justify-center shrink-0 self-end mb-1 text-purple-200">
                    <Bot className="w-3.5 h-3.5" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] p-3.5 rounded-2xl text-xs leading-relaxed shadow-sm ${
                    msg.sender === "user"
                      ? "bg-[#5b43ae] text-white font-medium rounded-br-sm"
                      : "bg-white/[0.06] text-purple-100 border border-white/10 rounded-bl-sm"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>

                  {/* Tool Badges */}
                  {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center gap-1.5">
                      <span className="text-[9px] text-purple-300 font-semibold flex items-center gap-1">
                        <Zap className="w-2.5 h-2.5 text-purple-400" /> Executed:
                      </span>
                      {msg.toolsUsed.map((tool) => (
                        <span
                          key={tool}
                          className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-[#482896]/50 text-purple-200 border border-purple-400/30"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-2 text-[9px] text-purple-300/50 font-medium">
                    <span>{msg.latencyMs ? `${msg.latencyMs}ms` : ""}</span>
                    <span>{msg.time}</span>
                  </div>
                </div>
              </div>
            ))}
            {isGenerating && (
              <div className="flex items-center gap-2 text-xs text-purple-200/70 p-3 bg-white/[0.04] rounded-2xl border border-white/10">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-400" />
                <span className="text-[11px] font-medium">
                  {agentMode === "orchestrator"
                    ? "Orchestrating multi-agent swarm..."
                    : "Jarvis is synthesizing..."}
                </span>
              </div>
            )}
          </div>

          {/* Input Box */}
          <div className="p-3 border-t border-white/10 bg-[#1a0e3c] backdrop-blur-md">
            <div className="relative flex items-center">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
                placeholder={
                  isGenerating
                    ? "Executing..."
                    : agentMode === "orchestrator"
                    ? "Dispatch directive (e.g. 'Create meeting at 4pm...')"
                    : "Ask Jarvis..."
                }
                disabled={isGenerating}
                className="w-full bg-white/[0.06] border border-white/15 rounded-full py-2.5 pl-4 pr-11 text-xs text-white placeholder-purple-200/40 focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400/50 transition-all"
              />
              <button
                onClick={handleSend}
                disabled={isGenerating || !inputMessage.trim()}
                className="absolute right-1.5 text-white bg-[#5b43ae] hover:bg-[#4d379a] p-2 rounded-full disabled:opacity-40 disabled:hover:bg-[#5b43ae] transition-all cursor-pointer shadow-sm shadow-purple-950/40"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Action Button (FAB) */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Toggle AI Assistant"
        className="w-14 h-14 rounded-full bg-[#5b43ae] hover:bg-[#4d379a] text-white shadow-2xl shadow-purple-950/50 flex items-center justify-center hover:scale-105 active:scale-95 transition-all duration-200 group relative border border-white/20 cursor-pointer"
      >
        <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-purple-400 border-2 border-[#12082d]"></span>
        </span>
        {isOpen ? (
          <X className="w-6 h-6 transition-transform group-hover:rotate-90 duration-200" />
        ) : (
          <Sparkles className="w-6 h-6 transition-transform group-hover:scale-110 duration-200" />
        )}
      </button>
    </div>
  );
}
