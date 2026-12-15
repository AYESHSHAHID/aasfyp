"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const agents = [
  {
    number: "01",
    title: "Email intelligence",
    description:
      "Understands incoming messages, prioritizes requests, drafts context-aware replies, and reduces inbox workload.",
  },
  {
    number: "02",
    title: "Smart scheduling",
    description:
      "Coordinates calendars, resolves conflicts, and turns natural-language requests into organized meetings.",
  },
  {
    number: "03",
    title: "Social workflows",
    description:
      "Assists with content planning, publishing routines, and repetitive social media management tasks.",
  },
  {
    number: "04",
    title: "Communication monitor",
    description:
      "Watches important channels, surfaces relevant updates, and routes notifications to the right workflow.",
  },
];

const objectives = [
  "Create a collaborative multi-agent workflow automation system.",
  "Run Large Language Models locally through Ollama.",
  "Automate email, scheduling, social, and communication tasks.",
  "Reduce cloud dependence and recurring API costs.",
  "Improve productivity through intelligent task coordination.",
  "Keep sensitive data private through local processing.",
];

const results = [
  { task: "Email response", manual: "4 min", aas: "30 sec", reduction: "87%" },
  { task: "Meeting scheduling", manual: "10 min", aas: "1 min", reduction: "90%" },
  { task: "Social management", manual: "5 min", aas: "20 sec", reduction: "93%" },
];

const references = [
  "Russell, S., & Norvig, P. (2021). Artificial Intelligence: A Modern Approach (4th ed.). Pearson.",
  "Wooldridge, M. (2009). An Introduction to Multi-Agent Systems (2nd ed.). John Wiley & Sons.",
  "Brown, T. B., Mann, B., Ryder, N., et al. (2020). Language Models are Few-Shot Learners. NeurIPS, 33.",
  "Vaswani, A., Shazeer, N., Parmar, N., et al. (2017). Attention Is All You Need. NeurIPS, 30.",
  "Ollama, PostgreSQL, ChromaDB, FastAPI, and Next.js technical documentation (2025).",
];

function Arrow() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none">
      <path
        d="M4 10h11M11 6l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface WebsiteShowcaseProps {
  onEnterDashboard?: () => void;
  isAuthenticated?: boolean;
}

export default function WebsiteShowcase({ onEnterDashboard, isAuthenticated }: WebsiteShowcaseProps = {}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");

  useEffect(() => {
    const onScroll = () => {
      const sections = ["overview", "architecture", "methodology", "results"];
      const current = [...sections].reverse().find((id) => {
        const element = document.getElementById(id);
        return element && element.getBoundingClientRect().top <= 160;
      });
      if (current) setActiveSection(current);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <main className="overflow-hidden bg-[#f9f7ff] text-[#21173d] selection:bg-[#d8ccff] selection:text-[#241840]">
      {/* ─── Top Header Navigation ─────────────────────────────────── */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-[#493476]/10 bg-[#f9f7ff]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between px-5 sm:px-8">
          <a
            href="#top"
            onClick={closeMenu}
            className="flex items-center gap-3"
            aria-label="Autonomous AI Suite home"
          >
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#5b43ae] text-[11px] font-bold tracking-[0.08em] text-white">
              AAS
            </span>
            <span className="font-display text-[19px] font-semibold">Autonomous AI Suite</span>
          </a>

          <nav className="hidden items-center gap-8 md:flex" aria-label="Primary navigation">
            {["overview", "architecture", "methodology", "results"].map((item) => (
              <a
                key={item}
                href={`#${item}`}
                className={`nav-link capitalize ${activeSection === item ? "text-[#5b43ae]" : "text-[#4f4860]"}`}
              >
                {item}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <a href="#results" className="button-secondary hidden sm:inline-flex text-xs py-2 px-4 min-h-[40px]">
              View findings
            </a>

            {onEnterDashboard ? (
              <button
                type="button"
                onClick={onEnterDashboard}
                className="button-primary inline-flex text-xs py-2 px-5 min-h-[40px]"
              >
                <span>{isAuthenticated ? "Open Dashboard" : "Launch Suite"}</span> <Arrow />
              </button>
            ) : (
              <Link href="/login" className="button-primary inline-flex text-xs py-2 px-5 min-h-[40px]">
                <span>Launch Suite</span> <Arrow />
              </Link>
            )}

            <button
              type="button"
              className="grid h-10 w-10 place-items-center rounded-full border border-[#5b43ae]/20 md:hidden"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-label="Toggle navigation"
            >
              <span className="flex w-4 flex-col gap-1.5">
                <span className="h-px w-full bg-current" />
                <span className="h-px w-full bg-current" />
              </span>
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav
            className="border-t border-[#493476]/10 bg-[#f9f7ff] px-5 py-4 md:hidden"
            aria-label="Mobile navigation"
          >
            {["overview", "architecture", "methodology", "results"].map((item) => (
              <a
                key={item}
                href={`#${item}`}
                onClick={closeMenu}
                className="block border-b border-[#493476]/10 py-3 capitalize text-[#21173d]"
              >
                {item}
              </a>
            ))}
            {onEnterDashboard && (
              <button
                type="button"
                onClick={() => {
                  closeMenu();
                  onEnterDashboard();
                }}
                className="w-full mt-3 button-primary"
              >
                {isAuthenticated ? "Open Dashboard" : "Launch Suite"} <Arrow />
              </button>
            )}
          </nav>
        )}
      </header>

      {/* ─── Hero Section: Workflows, made autonomous ──────────────── */}
      <section id="top" className="relative pt-[72px] pb-8 lg:pb-12">
        <div className="hero-haze absolute inset-0" />
        <div className="relative mx-auto grid max-w-[1240px] items-center gap-12 px-5 py-12 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:py-16">
          <div className="relative z-10">
            <p className="eyebrow mb-7">Local intelligence · Coordinated action</p>
            <h1 className="font-display max-w-[760px] text-[clamp(3.4rem,7.4vw,7rem)] leading-[.87] tracking-[-0.055em]">
              Workflows,
              <br />
              made <span className="italic text-[#684dbd]">autonomous.</span>
            </h1>
            <p className="mt-8 max-w-[590px] text-lg leading-8 text-[#5f5871]">
              A privacy-first multi-agent platform that coordinates email, scheduling, social media,
              and communication workflows using locally hosted AI.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <a href="#overview" className="button-primary">
                Explore the research <Arrow />
              </a>
              <a href="#results" className="button-secondary">
                View performance
              </a>
            </div>
            <div className="mt-14 flex flex-wrap gap-x-10 gap-y-5 border-t border-[#4d3875]/15 pt-6">
              <div>
                <p className="metric-small">92%</p>
                <p className="metric-label">Workflow efficiency</p>
              </div>
              <div>
                <p className="metric-small">0</p>
                <p className="metric-label">Cloud API costs</p>
              </div>
              <div>
                <p className="metric-small">Local</p>
                <p className="metric-label">Data processing</p>
              </div>
            </div>
          </div>

          {/* Interactive Multi-agent Orbit & Core Visualization */}
          <div
            className="relative mx-auto aspect-square w-full max-w-[570px]"
            aria-label="Multi-agent system visualization"
          >
            <div className="agent-orb absolute inset-[10%] rounded-full" />
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="core-node">
              <span className="text-[10px] font-bold tracking-[0.22em] text-[#7d68c4]">
                ORCHESTRATOR
              </span>
              <strong className="mt-2 font-display text-2xl font-medium text-[#21173d]">AAS Core</strong>
              <span className="mt-1 text-xs text-[#6a6178]">Local LLM · Ollama</span>
            </div>
            <div className="agent-chip chip-email">
              <span>01</span>Email
            </div>
            <div className="agent-chip chip-calendar">
              <span>02</span>Calendar
            </div>
            <div className="agent-chip chip-social">
              <span>03</span>Social
            </div>
            <div className="agent-chip chip-monitor">
              <span>04</span>Monitor
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 01: Research Overview ─────────────────────────── */}
      <section id="overview" className="section-shell scroll-mt-20">
        <div className="section-grid">
          <div>
            <p className="eyebrow">01 · Research overview</p>
            <h2 className="section-title mt-5">Intelligence without surrendering control.</h2>
          </div>
          <div className="space-y-6 text-[17px] leading-8 text-[#5f5871]">
            <p>
              Artificial Intelligence is reshaping everyday digital work, yet most automation
              platforms depend on cloud services—creating recurring expenses, connectivity
              constraints, and data privacy concerns.
            </p>
            <p>
              The Autonomous AI Suite introduces a locally hosted, multi-agent alternative.
              Specialized agents handle common office workflows while a central orchestrator
              coordinates tasks, context, and memory.
            </p>
          </div>
        </div>

        <div className="mt-20 grid gap-5 lg:grid-cols-3">
          <article className="feature-card lg:col-span-2">
            <span className="card-number">THE PROBLEM</span>
            <h3 className="mt-14 max-w-[720px] font-display text-3xl leading-tight sm:text-5xl">
              Repetitive digital work consumes time. Cloud intelligence consumes budget and trust.
            </h3>
            <p className="mt-7 max-w-[680px] text-base leading-7 text-[#696176]">
              Rule-based automation lacks context, while cloud-first AI can expose sensitive
              information and increase operating costs. Organizations need adaptive automation that
              stays under their control.
            </p>
          </article>
          <article className="feature-card feature-card-purple">
            <span className="card-number text-white/60">THE RESPONSE</span>
            <p className="mt-16 font-display text-4xl leading-[1.06]">
              Private by design. Intelligent by collaboration.
            </p>
            <div className="mt-16 h-px bg-white/25" />
            <p className="mt-6 text-sm leading-6 text-white/75">
              Local models, event-driven workflows, contextual memory, and one coordinated agent
              network.
            </p>
          </article>
        </div>

        <div className="mt-24 grid gap-10 border-t border-[#4d3875]/15 pt-12 md:grid-cols-[.65fr_1.35fr]">
          <div>
            <p className="eyebrow">Research objectives</p>
          </div>
          <div className="grid gap-x-10 sm:grid-cols-2">
            {objectives.map((objective, index) => (
              <div key={objective} className="flex gap-5 border-b border-[#4d3875]/15 py-5">
                <span className="text-xs font-bold text-[#806bc6]">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <p className="leading-6 text-[#4f4860]">{objective}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── SECTION 02: Agent Architecture ("One suite. Four specialists.") ── */}
      <section id="architecture" className="relative scroll-mt-16 bg-[#22173e] py-28 text-white">
        <div className="architecture-glow absolute inset-0" />
        <div className="relative mx-auto max-w-[1240px] px-5 sm:px-8">
          <div className="section-grid">
            <div>
              <p className="eyebrow text-[#c8baf7]">02 · Agent architecture</p>
              <h2 className="section-title mt-5 text-white">
                One suite.
                <br />
                Four specialists.
              </h2>
            </div>
            <div className="self-end">
              <p className="max-w-[580px] text-lg leading-8 text-white/65">
                Each agent focuses on a distinct workflow. The orchestrator interprets requests,
                delegates work, shares context, and coordinates results through an event-driven
                system.
              </p>
            </div>
          </div>
          <div className="mt-20 grid gap-px overflow-hidden rounded-[28px] border border-white/10 bg-white/10 md:grid-cols-2">
            {agents.map((agent) => (
              <article
                key={agent.number}
                className="group bg-[#261a44]/90 p-8 transition-colors duration-300 hover:bg-[#302052] sm:p-10"
              >
                <div className="flex items-start justify-between">
                  <span className="text-xs font-bold tracking-[0.2em] text-[#aa96ef]">
                    {agent.number}
                  </span>
                  <span className="grid h-9 w-9 place-items-center rounded-full border border-white/15 text-white/70 transition-transform duration-300 group-hover:translate-x-1">
                    <Arrow />
                  </span>
                </div>
                <h3 className="mt-16 font-display text-3xl">{agent.title}</h3>
                <p className="mt-4 max-w-[430px] leading-7 text-white/60">{agent.description}</p>
              </article>
            ))}
          </div>
          <div className="mt-16 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold tracking-[0.08em] text-white/65">
            {["Next.js", "FastAPI", "Ollama", "PostgreSQL", "ChromaDB", "Python"].map((tech) => (
              <span key={tech} className="rounded-full border border-white/15 bg-white/5 px-5 py-3">
                {tech}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ─── SECTION 03: Methodology ("Built to test a practical question.") ── */}
      <section id="methodology" className="section-shell scroll-mt-20">
        <div className="max-w-[790px]">
          <p className="eyebrow">03 · Methodology</p>
          <h2 className="section-title mt-5">Built to test a practical question.</h2>
          <p className="mt-7 text-lg leading-8 text-[#5f5871]">
            Can locally hosted AI deliver effective workflow automation without depending on
            external cloud APIs? The study followed a pragmatic software engineering process to find
            out.
          </p>
        </div>

        <div className="method-line mt-20 grid gap-10 md:grid-cols-4">
          {[
            ["01", "Design", "Analyze workflows and create a modular, event-driven architecture."],
            [
              "02",
              "Integrate",
              "Connect specialized agents, local language models, and memory systems.",
            ],
            [
              "03",
              "Execute",
              "Run email, scheduling, social, and monitoring scenarios manually and with AAS.",
            ],
            [
              "04",
              "Evaluate",
              "Compare accuracy, completion time, workload, cost, and efficiency.",
            ],
          ].map(([number, title, copy]) => (
            <article key={number} className="relative pt-9">
              <span className="step-dot">{number}</span>
              <h3 className="font-display text-3xl">{title}</h3>
              <p className="mt-4 text-sm leading-6 text-[#6b6478]">{copy}</p>
            </article>
          ))}
        </div>

        <div className="mt-24 grid gap-5 md:grid-cols-2">
          <article className="soft-card">
            <p className="eyebrow">Scope</p>
            <ul className="mt-8 space-y-4 text-[#544c64]">
              {[
                "Smart email and reply generation",
                "Automated calendar organization",
                "Social media workflow automation",
                "Communication and notification monitoring",
                "Database-backed contextual memory",
                "Local model deployment with Ollama",
              ].map((item) => (
                <li key={item} className="list-row">
                  <span />
                  {item}
                </li>
              ))}
            </ul>
          </article>
          <article className="soft-card bg-[#eee9fb]">
            <p className="eyebrow">Current limitations</p>
            <ul className="mt-8 space-y-4 text-[#544c64]">
              {[
                "Primarily tested in controlled environments",
                "Accuracy depends on the selected language model",
                "Larger deployments require capable hardware",
                "Voice and live collaboration are not yet available",
                "Enterprise scalability needs additional evaluation",
              ].map((item) => (
                <li key={item} className="list-row">
                  <span />
                  {item}
                </li>
              ))}
            </ul>
          </article>
        </div>
      </section>

      {/* ─── SECTION 04: Results & Findings ("Faster work. Lower cost.") ── */}
      <section id="results" className="relative scroll-mt-16 py-28">
        <div className="results-bg absolute inset-0" />
        <div className="relative mx-auto max-w-[1240px] px-5 sm:px-8">
          <div className="grid gap-12 lg:grid-cols-[.85fr_1.15fr] lg:items-end">
            <div>
              <p className="eyebrow text-white/65">04 · Results & findings</p>
              <h2 className="section-title mt-5 text-white">
                Faster work.
                <br />
                Lower cost.
              </h2>
            </div>
            <p className="max-w-[650px] text-lg leading-8 text-white/75">
              Across standard office automation scenarios, AAS reduced completion time by up to 93%,
              removed cloud API costs, and maintained 85% response accuracy.
            </p>
          </div>

          <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["92%", "Workflow automation efficiency"],
              ["85%", "Response accuracy"],
              ["100%", "Cloud API cost reduction"],
              ["80%", "Manual workload reduction"],
            ].map(([value, label]) => (
              <article key={label} className="result-stat">
                <strong className="font-display text-5xl font-medium sm:text-6xl">{value}</strong>
                <p className="mt-8 text-sm leading-5 text-white/65">{label}</p>
              </article>
            ))}
          </div>

          <div className="mt-5 overflow-hidden rounded-[26px] border border-white/20 bg-[#422c7a]/45 backdrop-blur-xl">
            <div className="hidden grid-cols-[1.3fr_1fr_1fr_1fr] border-b border-white/15 px-7 py-4 text-xs font-bold uppercase tracking-[0.16em] text-white/50 sm:grid">
              <span>Workflow</span>
              <span>Manual</span>
              <span>With AAS</span>
              <span>Time saved</span>
            </div>
            {results.map((row) => (
              <div
                key={row.task}
                className="grid gap-3 border-b border-white/15 px-7 py-6 last:border-0 sm:grid-cols-[1.3fr_1fr_1fr_1fr] sm:items-center"
              >
                <strong className="font-display text-xl font-medium text-white">{row.task}</strong>
                <span className="text-white/60">
                  <small className="mr-2 sm:hidden">Manual:</small>
                  {row.manual}
                </span>
                <span className="text-white/85">
                  <small className="mr-2 sm:hidden">AAS:</small>
                  {row.aas}
                </span>
                <span className="w-fit rounded-full bg-white px-3 py-1.5 text-sm font-bold text-[#533a91]">
                  {row.reduction}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── SECTION 05: Discussion ("A viable local-first alternative.") ── */}
      <section className="section-shell">
        <div className="grid gap-16 lg:grid-cols-[.9fr_1.1fr]">
          <div>
            <p className="eyebrow">05 · Discussion</p>
            <h2 className="section-title mt-5">A viable local-first alternative.</h2>
          </div>
          <div className="space-y-10">
            {[
              [
                "What the findings mean",
                "Specialized agents can collaborate effectively to reduce task time and manual effort. Local LLMs provide useful contextual intelligence while keeping information inside the organization’s environment.",
              ],
              [
                "How it advances prior work",
                "Unlike rule-based tools such as Zapier or IFTTT, AAS combines flexible reasoning, multi-agent teamwork, event-driven processing, and contextual memory within one privacy-centered platform.",
              ],
              [
                "Where the challenge remains",
                "Response accuracy of approximately 85% means some work still benefits from human review. Hardware requirements and orchestration complexity also grow as models and agent networks expand.",
              ],
            ].map(([title, copy], index) => (
              <article key={title} className="border-b border-[#4d3875]/15 pb-9">
                <div className="flex gap-6">
                  <span className="text-xs font-bold text-[#806bc6]">0{index + 1}</span>
                  <div>
                    <h3 className="font-display text-2xl">{title}</h3>
                    <p className="mt-4 leading-7 text-[#625a70]">{copy}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ─── SECTION 06: Conclusion Banner Card ────────────────────── */}
      <section className="mx-auto max-w-[1240px] px-5 pb-28 sm:px-8">
        <div className="conclusion-card">
          <div className="relative z-10 max-w-[870px]">
            <p className="eyebrow text-[#c7b9f2]">Conclusion</p>
            <blockquote className="mt-8 font-display text-[clamp(2.3rem,5vw,5rem)] leading-[1.02] tracking-[-0.035em] text-white">
              Local AI can be private, practical, and powerful enough to transform everyday work.
            </blockquote>
            <p className="mt-8 max-w-[690px] text-lg leading-8 text-white/65">
              By joining multi-agent architecture, event-driven processing, persistent memory, and
              Ollama-hosted models, the Autonomous AI Suite demonstrates a secure and economical
              path beyond cloud-first automation.
            </p>
            {onEnterDashboard ? (
              <button
                type="button"
                onClick={onEnterDashboard}
                className="mt-8 button-primary bg-white text-[#4a337d] hover:bg-purple-50 shadow-xl"
              >
                <span>Enter Executive Dashboard</span> <Arrow />
              </button>
            ) : (
              <Link
                href="/login"
                className="mt-8 button-primary bg-white text-[#4a337d] hover:bg-purple-50 shadow-xl inline-flex"
              >
                <span>Enter Executive Dashboard</span> <Arrow />
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ─── SECTION 07: Selected References Accordion ─────────────── */}
      <section className="border-t border-[#4d3875]/15 bg-white py-24">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
          <details className="references">
            <summary className="flex cursor-pointer items-center justify-between border-y border-[#4d3875]/15 py-6 font-display text-2xl">
              Selected references
              <span className="text-[#806bc6]">+</span>
            </summary>
            <ol className="grid gap-5 py-8 text-sm leading-6 text-[#625a70] md:grid-cols-2">
              {references.map((reference, index) => (
                <li key={reference}>
                  {index + 1}. {reference}
                </li>
              ))}
            </ol>
          </details>
        </div>
      </section>

      {/* ─── Footer ─────────────────────────────────────────────────── */}
      <footer className="bg-[#1d1433] px-5 py-10 text-white sm:px-8">
        <div className="mx-auto flex max-w-[1240px] flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <p className="font-display text-xl">Autonomous AI Suite</p>
          <p className="text-xs text-white/45">
            Multi-Agent Platform for Intelligent Workflow Automation · 2026
          </p>
        </div>
      </footer>
    </main>
  );
}