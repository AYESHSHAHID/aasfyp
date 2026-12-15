-- 011_provider_keys.sql
-- BYOK (Bring Your Own Key) infrastructure:
--   org_provider_keys  — encrypted per-org API keys for every AI provider
--   inference_cache    — response cache (cost-saving layer)
--   inference_usage    — per-call telemetry for cost dashboard

create table if not exists org_provider_keys (
  id                uuid        primary key default gen_random_uuid(),
  organization_id   uuid        not null references organizations(id) on delete cascade,
  provider          text        not null check (provider in (
                                  'openai','anthropic','gemini','groq',
                                  'runway','mistral','together','fireworks','ollama'
                                )),
  encrypted_key     bytea       not null,
  iv                bytea       not null,   -- 12-byte AES-GCM nonce
  auth_tag          bytea       not null,   -- 16-byte AES-GCM tag
  model_override    text,
  base_url_override text,
  enabled           boolean     not null default true,
  last_verified_at  timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique(organization_id, provider)
);

create index if not exists org_provider_keys_org_idx
  on org_provider_keys(organization_id);

-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists inference_cache (
  id               uuid        primary key default gen_random_uuid(),
  organization_id  uuid        not null references organizations(id) on delete cascade,
  cache_key        text        not null,  -- sha256(provider:model:prompt)
  response_text    text        not null,
  provider         text        not null,
  model            text        not null,
  tokens_saved     int         not null default 0,
  hit_count        int         not null default 1,
  expires_at       timestamptz not null,
  created_at       timestamptz not null default now(),
  unique(organization_id, cache_key)
);

create index if not exists inference_cache_lookup_idx
  on inference_cache(organization_id, cache_key)
  where expires_at > now();

create index if not exists inference_cache_expires_idx
  on inference_cache(expires_at);

-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists inference_usage (
  id               uuid        primary key default gen_random_uuid(),
  organization_id  uuid        not null references organizations(id) on delete cascade,
  provider         text        not null,
  model            text        not null,
  prompt_tokens    int         not null default 0,
  completion_tokens int        not null default 0,
  cache_hit        boolean     not null default false,
  latency_ms       int,
  task_type        text,
  created_at       timestamptz not null default now()
);

create index if not exists inference_usage_org_time_idx
  on inference_usage(organization_id, created_at desc);
