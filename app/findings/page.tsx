import type { Metadata } from "next";
import WebsiteShowcase from "@/components/WebsiteShowcase";

export const metadata: Metadata = {
  title: "Findings & Results | Autonomous AI Suite",
  description: "Empirical study results, efficiency metrics, and workflow comparisons for AAS.",
};

export default function FindingsPage() {
  return <WebsiteShowcase />;
}
