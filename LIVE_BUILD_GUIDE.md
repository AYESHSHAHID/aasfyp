# AAS Live Build Guide

This guide describes the production target for AAS. The repository currently
includes PostgreSQL-backed resource APIs, email/password sessions, organization
roles, audit events, an outbox worker, AI text generation through Gemini, and
provider adapters. Production OAuth, per-organization encrypted credentials,
webhooks, and hosted speech recognition still require provider setup and
additional implementation. Do not treat a UI adapter or configured credential
as proof that an external action succeeded.

## Current implementation

- Login, registration, and sign-out use the HTTP-only `aas_session` cookie.
- Resource APIs resolve organization scope from the authenticated session; the
  old in-memory API store is not used by those routes.
- Tasks, calendar, meetings, communications, dashboard, and analytics views
  load organization-scoped PostgreSQL records and show empty/error states
  instead of presenting sample KPIs as live data.
- Task descriptions, meeting briefs, and communication drafts can be generated
  through the authenticated Gemini endpoint when `GEMINI_API_KEY` is set.
- `npm run db:migrate` applies numbered migration files transactionally and
  records each applied file in `schema_migrations`.
- Gemini-backed drafts and chat require `GEMINI_API_KEY`. No mock AI response
  is returned when the key is absent.
- Social posts are stored as organization-scoped drafts. External publishing is
  intentionally disabled until organization-owned OAuth connections and
  encrypted provider tokens are implemented; do not use global environment
  credentials to publish across tenants.
- Voice input/output currently use browser speech APIs. Piper can provide
  server TTS when configured; Whisper STT and a verified Urdu TTS model are
  not wired in this local build.

## 0. Understand the cost boundary

The application software can be open-source and self-hosted. External account access is controlled by Meta, Google, Microsoft, and other providers. Their APIs may require app review, business verification, rate limits, or paid infrastructure. No guide can guarantee unlimited free access to third-party platforms.

Never implement personal WhatsApp Web scraping, browser-cookie automation, or Instagram password automation. Use official OAuth, Graph APIs, and webhooks only.

## 1. Prepare local infrastructure

Install:

- Node.js LTS
- Docker Desktop with its Linux engine running
- PostgreSQL 16 through the repository's `docker-compose.yml`
- Git
- Python and Piper for local TTS

Start PostgreSQL:

```powershell
docker compose up -d postgres
$env:DATABASE_URL = "postgresql://aas:aas_dev_password@localhost:5432/aas"
```

Copy `.env.example` to `.env.local`, set `DATABASE_URL`, and never commit
`.env.local`. Apply all migrations, including migration 007, with:

```powershell
npm run db:migrate
```

## 2. Make PostgreSQL the source of truth

Dashboard, task, calendar, communication, social, analytics, and voice API
routes use PostgreSQL-backed storage. The in-memory `lib/api-store.ts` is
legacy code and is not a source of truth.

Create tables for:

- organizations, users, sessions, roles
- integration accounts and encrypted provider tokens
- tasks, calendar events, communications, drafts, social posts
- vault documents, vault chunks, memory rules, preferences
- automation runs, outbox jobs, audit events, webhook deliveries

Every row must be organization-scoped. Continue using unique idempotency keys for mutations and webhook events. The
startup validator requires `DATABASE_URL`; there is no production in-memory
fallback.

## 3. Add real authentication and access management

The repository implements:

1. Email/password login and registration with secure HTTP-only cookies.
2. Organization membership and roles: `owner`, `admin`, `operator`, `viewer`.
3. Server-side authorization checks for organization resources.
4. Audit events for authentication, role changes, resource mutations, and AI requests.

Provider account ownership, OAuth lifecycle endpoints, and encrypted token
storage remain production work.

Do not use `organizationId` from an untrusted query string as authorization. Resolve organization membership from the authenticated session, and use query parameters only for local development until auth is implemented.

## 4. Connect calendars through official OAuth

Support Google Calendar and Microsoft Graph separately:

1. Create an OAuth app in each provider's developer console.
2. Register exact HTTPS redirect URLs for development and production.
3. Request minimum calendar scopes, not broad account access.
4. Exchange the authorization code server-side.
5. Encrypt refresh tokens before PostgreSQL storage.
6. Fetch events and availability using provider APIs.
7. Store provider event IDs and sync cursors.
8. Subscribe to provider change notifications where available.
9. Verify webhook signatures and enqueue sync jobs.
10. Require confirmation before creating, moving, or cancelling meetings.

Expose `/api/calendar`, `/api/calendar/connect`, `/api/calendar/callback`, and `/api/calendar/webhook`.

## 5. Connect WhatsApp correctly

The supported route is WhatsApp Business Platform / Cloud API:

1. Create a Meta developer app and WhatsApp Business account.
2. Configure a business phone number and approved message templates where required.
3. Request only the messaging permissions needed.
4. Implement webhook verification at `/api/integrations/whatsapp/webhook`.
5. Verify Meta signatures on every webhook.
6. Store message IDs and media IDs idempotently.
7. Download media server-side using short-lived signed access, validate MIME type and size, and store it temporarily.
8. Link each inbound item to an organization and an approved automation rule.

Important limitation: the official API does not grant arbitrary access to a person's private WhatsApp groups. For group content, use a supported business workflow such as forwarding/uploading content to the business number or an officially supported business group capability. Do not scrape WhatsApp Web.

## 6. Connect Instagram publishing

Use Instagram Graph API for an Instagram Professional account connected to a Facebook Page:

1. Add Instagram permissions to the Meta app.
2. Complete app review and business verification when Meta requires it.
3. Connect the Instagram account through OAuth.
4. Store the encrypted long-lived token and account ID.
5. Receive or select an approved image from the WhatsApp media pipeline.
6. Generate a caption from the image context and organization rules.
7. Run moderation, duplicate, brand, and permission checks.
8. Show a preview and require approval by default.
9. Create the Instagram media container, publish it, and store the returned media ID.
10. Poll or consume status and record failures/retries.

Use a clear CTA such as `DM us INFO` or `Link in bio`; ordinary Instagram captions generally do not make arbitrary URLs clickable.

## 7. Build the real WhatsApp-to-Instagram workflow

Use an outbox/job pipeline, never a synchronous webhook action:

```text
WhatsApp webhook
  -> verify signature
  -> persist event with unique provider message ID
  -> download and scan image
  -> create media review item
  -> generate caption + CTA
  -> apply memory/brand rules
  -> request human approval
  -> create Instagram container
  -> publish
  -> persist result and audit event
```

Each job needs a status, attempt count, next retry time, provider request ID, and dead-letter state. “Real time” means webhook-to-queue latency and status updates, not bypassing provider review or rate limits.

## 8. Add English and Urdu voice

### Speech input

Use local `faster-whisper` or `whisper.cpp` for speech-to-text. Whisper supports English and Urdu, but test Urdu accuracy with your own accents and vocabulary. Send audio over a secure WebSocket or WebRTC data channel; do not upload raw recordings permanently by default.

Pipeline:

```text
microphone -> VAD -> streaming audio -> Whisper -> language detection
           -> transcript -> intent parser -> permission check -> confirmation
```

### Speech output

Use local Piper for English with a tested voice model. For Urdu output, install and test an actual Urdu-capable model or system voice; do not label an English model as Urdu. Keep `/api/voice/tts` provider-neutral and return an explicit configuration error when the requested language has no installed voice.

For low-latency playback, generate short sentence chunks and stream them to the browser. Cache only non-sensitive audio and delete temporary files after the retention window.

### Voice safety

- Read-only commands can execute after authentication.
- Sending a WhatsApp reply, publishing Instagram content, deleting data, or changing calendar events requires explicit confirmation.
- Display the interpreted command before execution.
- Store intent, approval, actor, target, and result in `automation_runs` and `audit_events`.

## 9. Make the SaaS customizable

Add organization configuration for:

- brand name, logo, tone, language, timezone
- allowed integrations and role permissions
- caption templates and CTA rules
- content approval requirements
- memory namespaces and retention policies
- voice language, wake behavior, confirmation policy

Keep tenant configuration in PostgreSQL. Do not let a prompt or uploaded Markdown note override authorization rules.

## 10. Make Obsidian memory real

Treat Markdown as a portable representation, not as an authorization layer:

1. Import `.md` files from a selected vault directory.
2. Parse frontmatter, headings, tags, wiki links, and body.
3. Upsert by organization plus vault path and checksum.
4. Split notes into heading-aware chunks.
5. Search with PostgreSQL full-text search first.
6. Return source path and heading with every memory result.
7. Write changes back to Markdown only after an explicit sync decision.
8. Keep private vaults tenant-isolated and audit imports/exports.

## 11. Deploy in stages

### Local proof

Run PostgreSQL, Next.js, Piper, Whisper, and a local webhook tunnel. Test with Meta/Google/Microsoft sandbox or test accounts.

### Staging

Use HTTPS, a persistent PostgreSQL database, encrypted secrets, a worker process, backups, structured logs, rate limits, and provider webhook URLs. Complete OAuth and Meta app review before inviting users.

### Production

Add separate worker and web processes, monitoring, database backups, key rotation, data deletion/export, incident logging, webhook replay protection, and tenant-level quotas.

## 12. Definition of real readiness

The system is ready only when:

- PostgreSQL persists data across restarts.
- No API trusts organization identity from a client query alone.
- OAuth tokens are encrypted and revocable.
- Provider webhooks are signature-verified and idempotent.
- WhatsApp media reaches the system through an official supported API.
- Instagram posts are created through Instagram Graph API with approved permissions.
- English and Urdu transcripts are tested on representative audio.
- TTS returns actual generated audio or a clear error, never placeholder audio.
- High-impact actions require approval and have audit records.
- Failed jobs can be retried or inspected without duplicating external actions.
