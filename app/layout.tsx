import type { Metadata } from "next";
import "./tailwind.generated.css";
import ShaderBackground from "@/components/ShaderBackground";

export const metadata: Metadata = {
  title: "AAS - Autonomous AI Suite | Executive Assistant & Analytics",
  description: "Next.js Executive Assistant & Social Media Platform powered by Jarvis Voice AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#0A0C14] text-[#E4E1EE] antialiased">
        <ShaderBackground />
        {children}
      </body>
    </html>
  );
}
