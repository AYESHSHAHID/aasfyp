# Change Log

Append one line per change. Newest at top. No fluff — what changed and why, in one line.

2026-10-26 — repository cleanup — removed unused in-memory API store and generated build/temp artifacts; ignored local cookies and TypeScript build metadata

2026-09-14 — Phase 5 memory foundation — added Markdown parsing, organization-scoped upserts, heading chunks, PostgreSQL full-text search, authenticated import/export, explicit sync, and migration 004
2026-09-14 — Phase 5 memory workflow — added ZIP vault import, connected Memory Hub search/import/export controls, checksum skips, idempotent sync/import handling, and source heading display
2026-09-14 — Phase 5 completion hardening — added real bulk Markdown ZIP export, parser/path-safety tests, `npm run test:memory`, and verified the production build
2026-09-14 — Phase 6 organization configuration — moved organization branding, language, timezone, tone, integrations, permissions, templates, approval, retention, and voice settings to PostgreSQL with authenticated admin writes and tenant-isolation tests
2026-09-14 — dependency audit — production audit reports existing Next.js/PostCSS advisories; framework upgrade remains a separate maintenance task

Format: `YYYY-MM-DD — [file/area] — what changed`

2026-09-14 — Phase 7 worker startup — worker now loads `.env.local`/`.env`; applied the Phase 7 migration and verified the worker reaches its polling loop

2026-09-14 — Phase 7 outbox — added PostgreSQL job lifecycle, standalone worker, bounded retries, idempotency-aware enqueueing, and operator failed-job retry view; verified with production build

2026-09-14 — Phase 4 PostgreSQL APIs — migrated dashboard, workflow resources, analytics snapshots, and voice runs off api-store with role checks, idempotency, audit events, and restart persistence; verified with production build, auth checks, migration, and restart smoke test

---

2026-09-14 — Phase 3 authentication hardening — added repeatable HTTP integration checks for anonymous rejection, session-derived tenant isolation, organization separation, role restrictions, and logout invalidation; verified locally with `npm run test:auth`
2026-09-14 — Phase 2 database foundation — replaced the limited migration with durable PostgreSQL tables for identity, tenancy, workflow records, integrations, automation, delivery, preferences, and audit events, including tenant scoping, lifecycle fields, indexes, and idempotency constraints
2026-09-14 — Phase 2 persistence integration — wired task, calendar, communications, and social API CRUD through PostgreSQL with organization resolution, soft deletes, idempotency conflicts, and partial updates; verified end-to-end CRUD against the local database
2026-09-14 — Phase 1 readiness — installed Piper/Faster-Whisper, downloaded the local Piper voice, enforced DATABASE_URL startup validation, and verified the production memory API against PostgreSQL
2026-08-24 — live build guide — added LIVE_BUILD_GUIDE.md covering PostgreSQL, OAuth access management, calendar/social integrations, WhatsApp-to-Instagram jobs, Obsidian memory, and real-time voice
2026-08-24 — integration constraints — documented official API requirements, WhatsApp private-group limitations, Instagram Professional account requirements, voice confirmation, and real TTS/STT readiness checks
2026-08-24 — real persistence — added PostgreSQL client, local Docker Compose database, SQL migration, Obsidian vault document/chunk schema, and environment template
2026-08-24 — real memory API — replaced simulated memory CRUD with PostgreSQL-backed Markdown vault listing, search, and creation; missing database returns `503`
2026-08-24 — real TTS — added a Piper CLI adapter at `/api/voice/tts` with WAV responses, input limits, cleanup, and explicit `503` when Piper/model configuration is missing
2026-08-24 — infrastructure check — Docker CLI is installed but Docker Desktop Linux engine is unavailable, so the PostgreSQL container and migration could not be started
2026-08-24 — API expansion — added auth, calendar, tasks, communications, social, memory, analytics, and voice Route Handlers with organization-scoped CRUD and action contracts
2026-08-24 — API safety — added shared JSON validation, server-side organization selection, voice confirmation gating, and consistent 404/409 error responses
2026-08-24 — API validation — production build and smoke tests passed across every planned module; voice execution is rejected without explicit confirmation
2026-08-24 — backend API — added executable `/api/health` and `/api/dashboard` Route Handlers with typed dashboard data and organization-aware 404 handling
2026-08-24 — backend validation — production build and API smoke tests passed for health, demo dashboard, and unknown organization responses
2026-08-24 — backend planning — added BACKEND_PLAN.md with API boundaries, data model, security, async jobs, and delivery order
2026-08-24 — live frontend — launched Next.js on http://localhost:3000 and verified the styled dashboard in the browser
2026-08-24 — frontend build — generated app/tailwind.generated.css and removed the malformed PostCSS configuration so Tailwind utilities render in Next.js
2026-08-24 — Stitch review — inspected the linked Stitch project; reference content was authentication-gated, so the existing dark minimal glass direction remained the local basis
2026-08-19 — .github/agents — added the AAS Executive Assistant custom agent from the repository instructions

2026-08-19 — repo setup — added copilot-instructions.md, LOGS.md, DECISIONS.md for token-efficient Copilot workflow
