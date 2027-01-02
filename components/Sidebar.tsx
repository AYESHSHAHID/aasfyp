"use client";

import {
  LayoutDashboard,
  Mic,
  Calendar,
  CheckSquare,
  Mail,
  Video,
  Share2,
  BarChart3,
  Brain,
  Cpu,
  Settings,
  Sparkles,
  Film,
} from "lucide-react";

interface SidebarProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  onViewWebsite?: () => void;
}

export default function Sidebar({ currentTab, onTabChange, onViewWebsite }: SidebarProps) {
  const navSections = [
    {
      title: "OVERVIEW",
      items: [
        { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
        { id: "intelligence", label: "Jarvis Voice AI", icon: Mic, badge: "AI" },
      ],
    },
    {
      title: "EXECUTIVE PRODUCTIVITY",
      items: [
        { id: "calendar", label: "Calendar", icon: Calendar },
        { id: "tasks", label: "Tasks", icon: CheckSquare },
        { id: "mail", label: "Communications", icon: Mail },
        { id: "meetings", label: "Meetings", icon: Video },
      ],
    },
    {
      title: "OPERATIONS & INTELLIGENCE",
      items: [
        { id: "social", label: "Social Suite", icon: Share2 },
        { id: "video", label: "Video Studio", icon: Film, badge: "AI" },
        { id: "analytics", label: "Analytics", icon: BarChart3 },
        { id: "memory", label: "Memory & Rules", icon: Brain },
        { id: "operations", label: "Agent Swarm Hub", icon: Cpu, badge: "Swarm" },
      ],
    },
  ];

  return (
    <aside className="w-64 bg-[#12082d] text-white h-screen border-r border-white/10 flex flex-col justify-between p-4 fixed top-0 left-0 z-50 hidden md:flex select-none">
      <div className="flex flex-col h-full overflow-hidden">
        {/* Brand Header */}
        <div
          onClick={() => onTabChange("dashboard")}
          className="flex items-center gap-3 px-2 py-3 mb-4 cursor-pointer group rounded-2xl hover:bg-white/[0.04] transition-all"
        >
          <div className="w-9 h-9 rounded-full bg-[#482896] flex items-center justify-center font-black text-white text-xs tracking-tight shadow-md shadow-purple-950/40">
            AAS
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-serif font-bold text-base tracking-tight text-white leading-none">AAS</h1>
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
            </div>
            <p className="text-[10px] text-purple-200/60 font-semibold tracking-wider uppercase mt-1">
              Autonomous AI Suite
            </p>
          </div>
        </div>

        {/* Navigation Sections */}
        <div className="flex-1 overflow-y-auto space-y-5 pr-1 py-1">
          {navSections.map((section) => (
            <div key={section.title} className="space-y-1">
              <p className="px-3 text-[10px] font-bold text-purple-300/50 tracking-wider uppercase mb-1.5">
                {section.title}
              </p>
              {section.items.map((item) => {
                const isActive = currentTab === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => onTabChange(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 group relative ${
                      isActive
                        ? "bg-[#482896] text-white shadow-sm"
                        : "text-purple-200/70 hover:text-white hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-1.5 rounded-lg transition-colors ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-white/[0.04] text-purple-200/70 group-hover:text-white group-hover:bg-white/[0.08]"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="tracking-tight">{item.label}</span>
                    </div>

                    {item.badge && (
                      <span className="px-1.5 py-0.5 text-[9px] font-bold rounded-md bg-purple-500/20 text-purple-200 border border-purple-500/30">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Bottom Website Link & Settings */}
        <div className="pt-3 border-t border-white/10 space-y-1">
          {onViewWebsite && (
            <button
              onClick={onViewWebsite}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-purple-200/70 hover:text-white hover:bg-white/[0.05] transition-all"
            >
              <Sparkles className="w-4 h-4 text-purple-300" />
              <span>Showcase Website</span>
            </button>
          )}
          <button
            onClick={() => onTabChange("settings")}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
              currentTab === "settings"
                ? "bg-[#482896] text-white"
                : "text-purple-200/70 hover:text-white hover:bg-white/[0.05]"
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </button>
        </div>
      </div>
    </aside>
  );
}