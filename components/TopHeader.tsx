"use client";

import { Search, Bell, LogOut, Menu, ShieldCheck, Sparkles, ArrowLeft } from "lucide-react";
import Link from "next/link";

interface TopHeaderProps {
  onToggleMobileMenu?: () => void;
  onSignOut?: () => void;
  onViewWebsite?: () => void;
  user?: { name: string; email: string } | null;
}

export default function TopHeader({ onToggleMobileMenu, onSignOut, onViewWebsite, user }: TopHeaderProps) {
  const userInitial = (user?.name || user?.email || "A").slice(0, 1).toUpperCase();

  return (
    <header className="bg-white/85 backdrop-blur-xl w-full h-16 border border-purple-100 flex justify-between items-center px-5 mb-8 rounded-2xl shadow-sm z-40">
      {/* Left: Mobile Menu & Search */}
      <div className="flex items-center gap-4 flex-1">
        <button
          onClick={onToggleMobileMenu}
          className="md:hidden text-slate-500 hover:text-[#13092e] p-2 rounded-xl hover:bg-purple-50 transition-all"
        >
          <Menu className="w-5 h-5" />
        </button>

        <span className="font-serif font-bold text-xl text-[#13092e] md:hidden tracking-tight">AAS</span>

        {/* Global Search Bar */}
        <div className="relative hidden md:flex items-center w-80 lg:w-96 group">
          <Search className="absolute left-3.5 w-4 h-4 text-slate-400 group-focus-within:text-[#482896] transition-colors pointer-events-none" />
          <input
            type="text"
            placeholder="Search intelligence, tasks, or prompt Jarvis..."
            className="w-full bg-[#faf9fc] border border-purple-100 rounded-xl py-2 pl-10 pr-12 text-xs font-normal text-[#13092e] placeholder-slate-400 focus:outline-none focus:border-[#482896] focus:ring-2 focus:ring-purple-500/10 transition-all shadow-inner"
          />
          <kbd className="absolute right-3 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 bg-white rounded border border-purple-100 shadow-2xs">
            /
          </kbd>
        </div>
      </div>

      {/* Right: AI Engine Status, Notifications & Profile */}
      <div className="flex items-center gap-3">
        {/* Public Website / Research Findings */}
        {onViewWebsite ? (
          <button
            onClick={onViewWebsite}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-purple-100/80 hover:bg-purple-200/80 text-[#482896] text-xs font-semibold transition-all shadow-xs"
            title="Return to Public Research Showcase"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Showcase Website</span>
          </button>
        ) : (
          <Link
            href="/website"
            target="_blank"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-purple-100/80 hover:bg-purple-200/80 text-[#482896] text-xs font-semibold transition-all shadow-xs"
            title="Open Public Findings & Research Website"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Showcase Website</span>
          </Link>
        )}

        {/* Status Pill */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Jarvis Online</span>
        </div>

        {/* Notifications */}
        <button className="text-slate-400 hover:text-[#13092e] transition-colors relative p-2.5 rounded-xl hover:bg-purple-50 border border-transparent">
          <Bell className="w-4 h-4" />
          <span className="absolute top-2 right-2 w-2 h-2 bg-[#482896] rounded-full ring-2 ring-white"></span>
        </button>

        {/* User Profile */}
        <div className="flex items-center gap-3 pl-3 border-l border-purple-100">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold text-[#13092e] tracking-tight leading-tight">
              {user?.name || "Executive User"}
            </p>
            <p className="text-[10px] text-slate-500 truncate max-w-[140px] font-medium">{user?.email}</p>
          </div>

          <div className="relative group">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#482896] text-white text-xs font-bold shadow-sm">
              {userInitial}
            </div>
          </div>

          <button
            onClick={onSignOut}
            title="Sign out"
            className="flex items-center gap-1.5 rounded-xl p-2 text-xs font-semibold text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-all"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}