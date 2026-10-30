"use client";

interface SidebarProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
}

export default function Sidebar({ currentTab, onTabChange }: SidebarProps) {
  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: "dashboard" },
    { id: "intelligence", label: "Jarvis Voice AI", icon: "graphic_eq" },
    { id: "calendar", label: "Calendar", icon: "calendar_today" },
    { id: "tasks", label: "Tasks", icon: "task_alt" },
    { id: "mail", label: "Mail", icon: "mail" },
    { id: "meetings", label: "Meetings", icon: "groups" },
    { id: "social", label: "Social Suite", icon: "share" },
    { id: "analytics", label: "Executive Analytics", icon: "analytics" },
    { id: "memory", label: "Memory & Rules", icon: "psychology" },
    { id: "operations", label: "Operations", icon: "monitoring" },
  ];

  return (
    <aside className="w-64 bg-[#13121b]/80 backdrop-blur-xl h-screen border-r border-white/10 flex flex-col justify-between p-4 fixed top-0 left-0 z-50 hidden md:flex">
      <div>
        {/* Brand Header */}
        <div
          onClick={() => onTabChange("dashboard")}
          className="flex items-center gap-3 px-2 py-4 mb-6 cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#8781ff] to-[#00e3fd] p-[1px]">
            <div className="w-full h-full bg-[#0A0C14] rounded-[11px] flex items-center justify-center font-bold text-[#c4c0ff] text-lg">
              A
            </div>
          </div>
          <div>
            <h1 className="font-extrabold text-xl tracking-tight text-white leading-none">AAS</h1>
            <p className="text-[11px] text-[#c7c4d8] font-medium tracking-wider uppercase mt-1">
              Executive Suite
            </p>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-white/10 text-[#c4c0ff] font-semibold border-b-2 border-[#8781ff] shadow-[0_0_12px_rgba(196,192,255,0.25)]"
                    : "text-[#c7c4d8] hover:text-white hover:bg-white/5"
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Footer */}
      <div className="space-y-3 pt-4 border-t border-white/10">
        <button
          onClick={() => onTabChange("settings")}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
            currentTab === "settings"
              ? "bg-white/10 text-[#c4c0ff] font-semibold border-b-2 border-[#8781ff]"
              : "text-[#c7c4d8] hover:text-white hover:bg-white/5"
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">settings</span>
          <span>Settings</span>
        </button>

        <button className="w-full py-3 px-4 bg-[#8781ff] hover:bg-[#c4c0ff] text-[#100069] rounded-xl font-semibold uppercase text-xs tracking-wider transition-colors flex items-center justify-center gap-2 shadow-lg">
          <span className="material-symbols-outlined text-[18px]">add</span>
          New Initiative
        </button>
      </div>
    </aside>
  );
}
