"use client";

import { useCallback, useEffect, useState } from "react";
import AuthScreen from "@/components/AuthScreen";
import Sidebar from "@/components/Sidebar";
import TopHeader from "@/components/TopHeader";
import DashboardOverview from "@/components/DashboardOverview";
import VoiceStudio from "@/components/VoiceStudio";
import AnalyticsDashboard from "@/components/AnalyticsDashboard";
import SettingsView from "@/components/SettingsView";
import CalendarView from "@/components/CalendarView";
import MemoryHubView from "@/components/MemoryHubView";
import SocialMediaView from "@/components/SocialMediaView";
import FloatingAIChat from "@/components/FloatingAIChat";
import OperationsView from "@/components/OperationsView";
import TasksView from "@/components/TasksView";
import MailView from "@/components/MailView";
import MeetingsView from "@/components/MeetingsView";
import WebsiteShowcase from "@/components/WebsiteShowcase";
import JarvisPanel from "@/components/JarvisPanel";
import VideoStudioView from "@/components/VideoStudioView";

export default function Home() {
  const [viewMode, setViewMode] = useState<"website" | "workspace">("website");
  const [currentTab, setCurrentTab] = useState("dashboard");
  const [authState, setAuthState] = useState<"loading" | "error" | "anonymous" | "authenticated">("loading");
  const [authError, setAuthError] = useState("");
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);

  const loadSession = useCallback(async () => {
    setAuthState("loading");
    setAuthError("");
    try {
      const response = await fetch("/api/auth");
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not check your session.");
      if (!result?.data?.authenticated) {
        setAuthState("anonymous");
        setUser(null);
        return;
      }
      setUser({ name: result.data.user.name, email: result.data.user.email });
      setAuthState("authenticated");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Could not check your session.");
      setAuthState("error");
    }
  }, []);

  useEffect(() => {
    void loadSession();
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("view") === "workspace") {
        setViewMode("workspace");
      }
    }
  }, [loadSession]);

  const signOut = async () => {
    try {
      const response = await fetch("/api/auth", { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setAuthError(result?.error ?? "Could not sign out.");
        return;
      }
      setUser(null);
      setAuthState("anonymous");
      setViewMode("website");
    } catch {
      setAuthError("Could not sign out. Check your connection and try again.");
    }
  };

  // If in website showcase mode, show the full Figma Website Showcase
  if (viewMode === "website") {
    return (
      <>
        <WebsiteShowcase
          isAuthenticated={authState === "authenticated"}
          onEnterDashboard={() => setViewMode("workspace")}
        />
        <JarvisPanel />
      </>
    );
  }

  // If workspace mode is chosen but user is anonymous, show AuthScreen with back link
  if (authState === "anonymous") {
    return (
      <AuthScreen
        onAuthenticated={() => {
          void loadSession();
          setViewMode("workspace");
        }}
        onBackToWebsite={() => setViewMode("website")}
      />
    );
  }

  if (authState === "loading") {
    return (
      <main className="relative z-10 flex min-h-screen items-center justify-center text-xs font-semibold text-purple-300 gap-3 bg-[#07040f]">
        <span className="w-5 h-5 border-2 border-[#482896] border-t-transparent rounded-full animate-spin" />
        <span>Authenticating session...</span>
      </main>
    );
  }

  if (authState === "error") {
    return (
      <main className="relative z-10 flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center bg-[#07040f]">
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 max-w-md">
          <p role="alert" className="text-xs font-medium text-red-300">{authError}</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => void loadSession()}
            className="rounded-full bg-purple-600 hover:bg-purple-500 px-6 py-2.5 text-xs font-bold text-white shadow-sm transition-all"
          >
            Retry Connection
          </button>
          <button
            onClick={() => setViewMode("website")}
            className="rounded-full border border-white/10 px-6 py-2.5 text-xs font-semibold text-white/60 hover:bg-white/[0.05] transition-all"
          >
            Back to Website
          </button>
        </div>
      </main>
    );
  }

  return (
    <div className="relative z-10 flex min-h-screen bg-[#07040f] text-[#ede9fe]">
      {/* Sidebar Navigation */}
      <Sidebar
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        onViewWebsite={() => setViewMode("website")}
      />

      {/* Main Content Area */}
      <main className="flex-1 md:ml-64 p-4 md:p-8 min-h-screen">
        <TopHeader
          user={user}
          onSignOut={() => void signOut()}
          onViewWebsite={() => setViewMode("website")}
        />

        {currentTab === "dashboard" && <DashboardOverview />}
        {currentTab === "intelligence" && <VoiceStudio />}
        {currentTab === "calendar" && <CalendarView />}
        {currentTab === "tasks" && <TasksView />}
        {currentTab === "mail" && <MailView />}
        {currentTab === "meetings" && <MeetingsView />}
        {currentTab === "social" && <SocialMediaView />}
        {currentTab === "video" && <VideoStudioView />}
        {currentTab === "analytics" && <AnalyticsDashboard />}
        {currentTab === "memory" && <MemoryHubView />}
        {currentTab === "operations" && <OperationsView />}
        {currentTab === "settings" && <SettingsView />}
      </main>

      {/* Persistent AI Chat Floating FAB & Drawer */}
      <FloatingAIChat />
    </div>
  );
}