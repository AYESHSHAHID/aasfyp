"use client";

export default function ShaderBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#faf9fc]">
      {/* Subtle Ambient Lilac & Violet Atmospheric Glow */}
      <div 
        className="absolute -top-[15%] right-[10%] w-[50vw] h-[50vw] rounded-full blur-[140px] opacity-40 pointer-events-none"
        style={{
          background: "radial-gradient(circle, rgba(92, 55, 176, 0.12) 0%, rgba(139, 92, 246, 0.04) 50%, transparent 70%)",
        }}
      />
      <div 
        className="absolute bottom-[10%] -left-[10%] w-[45vw] h-[45vw] rounded-full blur-[160px] opacity-35 pointer-events-none"
        style={{
          background: "radial-gradient(circle, rgba(72, 40, 150, 0.10) 0%, rgba(109, 68, 203, 0.03) 60%, transparent 75%)",
        }}
      />

      {/* Decorative Concentric Rings (matching Figma design) */}
      <div className="absolute -top-40 -right-40 w-[600px] h-[600px] rounded-full border border-purple-900/[0.04] pointer-events-none" />
      <div className="absolute -top-20 -right-20 w-[450px] h-[450px] rounded-full border border-purple-900/[0.04] pointer-events-none" />
    </div>
  );
}
