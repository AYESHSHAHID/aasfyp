"use client";

export default function ShaderBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" style={{ background: "#07040f" }}>
      {/* Primary violet orb — top right */}
      <div
        className="absolute rounded-full pointer-events-none"
        style={{
          width: "55vw",
          height: "55vw",
          top: "-18%",
          right: "-10%",
          background: "radial-gradient(circle, rgba(109,40,217,0.18) 0%, rgba(76,29,149,0.08) 45%, transparent 70%)",
          filter: "blur(80px)",
        }}
      />
      {/* Secondary violet orb — bottom left */}
      <div
        className="absolute rounded-full pointer-events-none"
        style={{
          width: "45vw",
          height: "45vw",
          bottom: "-12%",
          left: "-8%",
          background: "radial-gradient(circle, rgba(88,28,135,0.14) 0%, rgba(55,17,100,0.06) 55%, transparent 75%)",
          filter: "blur(100px)",
        }}
      />
      {/* Small accent orb — center */}
      <div
        className="absolute rounded-full pointer-events-none"
        style={{
          width: "30vw",
          height: "30vw",
          top: "35%",
          left: "40%",
          background: "radial-gradient(circle, rgba(124,58,237,0.07) 0%, transparent 65%)",
          filter: "blur(60px)",
        }}
      />
    </div>
  );
}
