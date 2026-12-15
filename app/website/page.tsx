import type { Metadata } from "next";
import WebsiteShowcase from "@/components/WebsiteShowcase";

export const metadata: Metadata = {
  title: "Autonomous AI Suite | Local-First AI Architecture & Findings",
  description: "Research findings, multi-agent architecture, and performance metrics for the Autonomous AI Suite.",
};

export default function WebsitePage() {
  return <WebsiteShowcase />;
}
