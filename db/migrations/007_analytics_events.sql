-- Migration 007: Analytics Events table
-- Stores granular event rows for real-time analytics ingestion.
-- Separate from analytics_snapshots (which stores pre-aggregated KPIs).

create table if not exists analytics_events (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  actor_id        text,
  event           text not null,
  resource_type   text,
  resource_id     text,
  properties      jsonb not null default '{}'::jsonb,
  occurred_at     timestamptz not null default now()
);

create index if not exists analytics_events_org_time_idx
  on analytics_events(organization_id, occurred_at desc);

create index if not exists analytics_events_org_event_idx
  on analytics_events(organization_id, event, occurred_at desc);

-- Calendar sync cursor column on integration_accounts (if not already present)
alter table integration_accounts add column if not exists sync_cursor jsonb not null default '{}'::jsonb;
