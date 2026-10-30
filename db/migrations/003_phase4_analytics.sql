create table if not exists analytics_snapshots (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  created_by uuid references users(id) on delete set null,
  name text not null default 'executive-overview',
  data jsonb not null default '{}'::jsonb,
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (organization_id, idempotency_key)
);

create index if not exists analytics_snapshots_org_idx on analytics_snapshots(organization_id, created_at desc);