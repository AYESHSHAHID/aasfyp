USE # Decisions Log

2026-09-14 — Phase 7 jobs — use PostgreSQL with `FOR UPDATE SKIP LOCKED` and explicit idempotency keys before external publishing; keeps claiming durable and retries operator-controlled

2026-09-14 — organization configuration — store organization behavior and presentation settings in one PostgreSQL row per organization; retain deployment secrets in server configuration — prevents tenant sharing without putting database/provider credentials into tenant-editable data

2026-09-14 — Phase 5 transport — use browser Markdown upload plus explicit JSON sync/export boundaries, with Obsidian/local-agent integration deferred — keeps hosted PostgreSQL authoritative without requiring filesystem access

Append one entry per decision. Newest at top. These are standing choices — Copilot should check here before re-deciding something already settled.

Format: `YYYY-MM-DD — [topic] — decision — why (optional, 1 line)`

2026-09-14 — Phase 4 persistence — use PostgreSQL workflow tables for dashboard aggregation, analytics snapshots, and voice automation runs, with operator-level mutation gates and replayed idempotency keys — removes process-local production state

---

2026-08-24 — live integration strategy — use official OAuth, Graph APIs, webhooks, and provider adapters for calendars, WhatsApp Business, and Instagram Professional accounts — avoids unsupported scraping and makes access revocable
2026-08-24 — real-time architecture — use verified webhooks plus an outbox/worker pipeline for media and social publishing, and WebSocket/WebRTC plus Whisper/Piper for voice — separates low-latency interaction from retryable external actions
2026-08-24 — SaaS customization — keep branding, language, timezone, CTA templates, approval policy, memory namespaces, and voice settings tenant-scoped in PostgreSQL — allows organizations to customize behavior without overriding authorization
2026-08-24 — persistence boundary — PostgreSQL is mandatory for real memory features and missing `DATABASE_URL` returns `503` rather than falling back to in-memory records — prevents false production readiness
2026-08-24 — Obsidian memory — store Markdown-compatible vault documents with frontmatter, body, path, checksum, searchable chunks, and organization ownership in PostgreSQL — preserves vault portability while enabling structured retrieval
2026-08-24 — TTS provider — use local Piper through a server-side process adapter and return WAV only after Piper succeeds — keeps TTS free/open-source without fabricating audio
2026-08-24 — local infrastructure — use Docker Compose with PostgreSQL 16 Alpine for development — reproducible and open-source, but requires Docker Desktop’s engine to be running
2026-08-24 — free backend stack — use only Next.js, TypeScript, Web APIs, and local in-memory storage for the runnable first version — avoids paid services and proprietary dependencies while keeping all API paths live
2026-08-24 — route consistency — use shared resource helpers for CRUD modules and dedicated handlers for auth, voice, dashboard, health, and analytics — reduces duplicated behavior while preserving domain-specific safety rules
2026-08-24 — voice execution — voice intake creates a confirmation-required action and only an explicit `confirm: true` request queues it — prevents irreversible automation from running accidentally
2026-08-24 — first backend slice — use a typed in-memory repository behind the dashboard service until database credentials and Prisma migrations are configured — enables immediate API/UI integration without inventing local database secrets
2026-08-24 — dashboard API contract — return `{ data: ... }` for successful reads and `{ error: ... }` with HTTP 404 for unknown organizations — gives the frontend a predictable response shape
2026-08-24 — backend foundation — use Next.js Route Handlers, PostgreSQL/Prisma, Redis-backed jobs, and server-side provider credentials — keeps the first backend close to the current app while supporting durable automation
2026-08-24 — automation safety — require validation, tenant scoping, idempotency keys, audit events, and confirmation gates for high-impact actions — protects executive data and prevents duplicate external actions
2026-08-24 — frontend styling recovery — import a generated Tailwind stylesheet because Next.js was serving literal @tailwind directives and rejecting the local PostCSS configuration — restores the existing UI without changing component APIs
2026-08-19 — design source of truth — use .github/copilot-instructions.md token table only, not DESIGN.md/screenshot/old HTML — keeps context small and cheap
