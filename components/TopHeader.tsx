"use client";

interface TopHeaderProps {
  onToggleMobileMenu?: () => void;
  onSignOut?: () => void;
  user?: { name: string; email: string } | null;
}

export default function TopHeader({ onToggleMobileMenu, onSignOut, user }: TopHeaderProps) {
  return (
    <header className="bg-[#13121b]/40 backdrop-blur-lg w-full h-16 border-b border-white/10 flex justify-between items-center px-6 mb-6 rounded-2xl z-40">
      {/* Left items: Mobile menu & search */}
      <div className="flex items-center gap-4">
        <button
          onClick={onToggleMobileMenu}
          className="md:hidden text-[#c7c4d8] hover:text-white p-2 rounded-lg"
        >
          <span className="material-symbols-outlined">menu</span>
        </button>

        <span className="font-bold text-xl text-white md:hidden tracking-tight">AAS</span>

        {/* Search Bar */}
        <div className="relative hidden md:flex items-center w-72 lg:w-96">
          <span className="material-symbols-outlined absolute left-3 text-[#c7c4d8] text-[20px] pointer-events-none">
            search
          </span>
          <input
            type="text"
            placeholder="Search insights, tasks, or voice logs..."
            className="w-full bg-[#1b1b24]/60 border border-white/10 rounded-full py-2 pl-10 pr-4 text-xs font-normal text-white placeholder-[#c7c4d8]/60 focus:outline-none focus:border-[#8781ff]/60 focus:ring-1 focus:ring-[#8781ff]/60 transition-all"
          />
        </div>
      </div>

      {/* Right items: Notifications & Profile Avatar */}
      <div className="flex items-center gap-4">
        <button className="text-[#c7c4d8] hover:text-[#c4c0ff] transition-colors relative p-2 rounded-full hover:bg-white/5">
          <span className="material-symbols-outlined text-[22px]">notifications</span>
          <span className="absolute top-2 right-2 w-2 h-2 bg-[#ffb4ab] rounded-full"></span>
        </button>

        <div className="flex items-center gap-3 pl-2 border-l border-white/10">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-semibold text-white">{user?.name || "AAS User"}</p>
            <p className="text-[10px] text-[#c7c4d8]">{user?.email}</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#1f1f28] text-sm font-bold text-[#c4c0ff] shadow-md">
            {(user?.name || user?.email || "A").slice(0, 1).toUpperCase()}
          </div>
          <button onClick={onSignOut} className="rounded-lg px-2 py-1 text-[10px] text-[#c7c4d8] hover:bg-white/5 hover:text-white">Sign out</button>
        </div>
      </div>
    </header>
  );
}
