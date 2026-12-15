-- ============================================================
-- Migration 010: Agent Skills with Row Level Security
-- ============================================================

create table if not exists agent_skills (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  description text not null,
  recipe jsonb not null,
  version integer not null default 1,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'retired')),
  author text not null,
  created_by_run_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name, version)
);

create index if not exists idx_agent_skills_org_status on agent_skills(organization_id, status);

-- Enable & force Row Level Security (RLS)
alter table agent_skills enable row level security;
alter table agent_skills force row level security;

-- Tenant Isolation Policy:
-- Checks app.current_organization_id session variable (set per-transaction via set_config).
-- Fails-closed: if the variable is unset or empty, nullif evaluates to NULL and returns 0 rows.
drop policy if exists agent_skills_tenant_isolation on agent_skills;
create policy agent_skills_tenant_isolation on agent_skills
  for all
  using (organization_id = nullif(current_setting('app.current_organization_id', true), '')::uuid)
  with check (organization_id = nullif(current_setting('app.current_organization_id', true), '')::uuid);
