"use client";

import { useState } from "react";
import { generateAIText } from "@/lib/ai-client";

type ChatMessage = {
  id: number;
  sender: "ai" | "user";
  text: string;
  time: string;
};

export default function FloatingAIChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [inputMessage, setInputMessage] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: "ai",
      text: "Ask me to draft, summarize, or reason about a task. I won't execute external actions from chat.",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    }
  ]);

  const handleSend = async () => {
    const prompt = inputMessage.trim();
    if (!prompt || isGenerating) return;

    const userMsg: ChatMessage = {
      id: Date.now(),
      sender: "user",
      text: inputMessage,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage("");
    setIsGenerating(true);
    try {
      const text = await generateAIText(`You are AAS, an executive assistant. Respond to the user's request with helpful text. Do not claim to have changed data, sent messages, published content, or taken external actions. If asked to perform an action, explain that you can prepare a draft but require a separate explicit workflow for execution.\n\nUser request:\n${prompt}`);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: "ai",
          text,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: "ai",
          text: error instanceof Error ? error.message : "AI request failed.",
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 md:bottom-8 md:right-8 z-50 flex flex-col items-end gap-4">
      {/* Expandable Chat Panel */}
      {isOpen && (
        <div className="glass-panel w-80 md:w-96 h-[420px] flex flex-col shadow-2xl rounded-2xl overflow-hidden border border-white/20 animate-in fade-in slide-in-from-bottom-4 duration-300">
          {/* Header */}
          <div className="p-4 border-b border-white/10 flex justify-between items-center bg-[#1b1b24]/60 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[#c4c0ff] ai-pulse">psychology</span>
              <div>
                <h3 className="text-sm font-semibold text-white">AAS Jarvis Assistant</h3>
                <p className="text-[10px] text-[#00e3fd] font-medium">Autonomous Core Active</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-[#c7c4d8] hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          {/* Messages Area */}
          <div className="flex-grow p-4 overflow-y-auto flex flex-col gap-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2 ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                {msg.sender === "ai" && (
                  <div className="w-7 h-7 rounded-full bg-[#8781ff]/20 border border-[#8781ff]/40 flex items-center justify-center flex-shrink-0 self-end mb-1">
                    <span className="material-symbols-outlined text-[#c4c0ff] text-xs">psychology</span>
                  </div>
                )}

                <div
                  className={`max-w-[82%] p-3 rounded-2xl text-xs leading-relaxed ${
                    msg.sender === "user"
                      ? "bg-[#8781ff] text-[#100069] font-medium rounded-br-xs"
                      : "bg-[#2a2933]/80 text-[#e4e1ee] border border-white/10 rounded-bl-xs"
                  }`}
                >
                  <p>{msg.text}</p>
                  <span
                    className={`block text-[9px] mt-1 text-right ${
                      msg.sender === "user" ? "text-[#100069]/70" : "text-[#c7c4d8]/60"
                    }`}
                  >
                    {msg.time}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Input Area */}
          <div className="p-3 border-t border-white/10 bg-[#0e0d16]/70">
            <div className="relative flex items-center">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
                placeholder={isGenerating ? "AAS is responding..." : "Ask AAS to draft or summarize..."}
                disabled={isGenerating}
                className="w-full bg-[#1f1f28]/80 border border-white/10 rounded-full py-2 pl-4 pr-10 text-xs text-white placeholder-[#c7c4d8]/50 focus:outline-none focus:border-[#8781ff]/60 transition-colors"
              />
              <button
                onClick={handleSend}
                disabled={isGenerating}
                className="absolute right-2 text-[#c4c0ff] hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">send</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Action Button (FAB) Trigger */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-14 h-14 rounded-full bg-[#8781ff] text-[#100069] shadow-xl flex items-center justify-center hover:bg-[#c4c0ff] transition-all duration-300 hover:scale-105 group relative"
      >
        <div className="absolute inset-0 rounded-full border border-[#8781ff]/60 ai-pulse pointer-events-none"></div>
        <span className="material-symbols-outlined text-[26px] transition-transform duration-300 group-hover:rotate-12">
          {isOpen ? "close" : "psychology"}
        </span>
      </button>
    </div>
  );
}
