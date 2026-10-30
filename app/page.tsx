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

export default function Home() {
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
    } catch {
      setAuthError("Could not sign out. Check your connection and try again.");
    }
  };

  if (authState === "loading") {
    return <main className="relative z-10 flex min-h-screen items-center justify-center text-sm text-[#c7c4d8]">Checking your session...</main>;
  }
  if (authState === "error") {
    return (
      <main className="relative z-10 flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <p role="alert" className="text-sm text-[#ffb4ab]">{authError}</p>
        <button onClick={() => void loadSession()} className="rounded-xl bg-[#8781ff] px-5 py-2 text-xs font-bold text-[#100069]">Retry</button>
      </main>
    );
  }
  if (authState === "anonymous") return <AuthScreen onAuthenticated={() => void loadSession()} />;

  return (
    <div className="relative z-10 flex min-h-screen bg-[#0A0C14]">
      {/* Sidebar Navigation */}
      <Sidebar currentTab={currentTab} onTabChange={setCurrentTab} />

      {/* Main Content Area */}
      <main className="flex-1 md:ml-64 p-4 md:p-8 min-h-screen">
        <TopHeader user={user} onSignOut={() => void signOut()} />

        {currentTab === "dashboard" && <DashboardOverview />}
        {currentTab === "intelligence" && <VoiceStudio />}
        {currentTab === "calendar" && <CalendarView />}
        {currentTab === "tasks" && <TasksView />}
        {currentTab === "mail" && <MailView />}
        {currentTab === "meetings" && <MeetingsView />}
        {currentTab === "social" && <SocialMediaView />}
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
