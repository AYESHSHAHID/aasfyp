# AAS — Autonomous AI Suite

AAS is a multi-tenant executive-assistant web app built with Next.js, PostgreSQL,
and a glassmorphism UI. Authenticated organizations can manage tasks, calendar
events, communications, social drafts, memory, analytics, and voice requests.

## Run locally

Requirements: Node.js LTS and PostgreSQL 16. Docker Compose is provided for a
local PostgreSQL instance.

```powershell
npm install
Copy-Item .env.example .env.local
docker compose up -d postgres
```

Set `DATABASE_URL` in `.env.local` to the connection string for your PostgreSQL
instance, then initialize the schema and run the app:

```powershell
npm run db:migrate
npm run dev
```

Open `http://localhost:3000`, then create an account or sign in. The first
account registration creates an organization and its owner membership. Do not
commit `.env.local`.

Tasks, calendar events, meeting briefs, communications, dashboard summaries,
social drafts, and analytics display organization data from PostgreSQL. New
organizations start with empty records; provider inbox and calendar sync are
not yet connected.

## Optional services

- **AI drafting/chat:** set `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) in
  `.env.local`. AI requests are made server-side and require an authenticated
  session. Task descriptions, meeting briefs, reply drafts, social drafts, and
  chat send the submitted text to Google Gemini when generation is requested.
- **Text-to-speech:** configure `PIPER_BIN` and `PIPER_MODEL`; `/api/voice/tts`
  returns a configuration error if Piper is unavailable.
- **Social publishing:** drafts can be stored now. External publishing is
  intentionally disabled until organization-owned OAuth connections and
  encrypted provider-token storage are implemented; platform credentials in
  global environment variables are not used to publish across tenants.

## Development checks

```powershell
npm run build
npm run test:auth
npm run test:memory
npm run test:organization-config
```

The auth integration test expects the app and a migrated PostgreSQL database to
be running. The application requires PostgreSQL; it does not fall back to an
in-memory store.

## Integration boundaries

The app includes server-side API adapters, but external providers still require
their own app registrations, credentials, permissions, and (where applicable)
provider review. Calendar account OAuth, per-organization encrypted provider
tokens, WhatsApp Business webhooks, and a hosted production speech-to-text
service are not configured by the local demo. Browser speech APIs are used for
voice input/output when supported. External actions must not be presented as
complete until the corresponding provider confirms them.
