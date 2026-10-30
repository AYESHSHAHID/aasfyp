create table if not exists organization_configurations (
  organization_id uuid primary key references organizations(id) on delete cascade,
  brand_name text not null default '',
  logo_url text not null default '',
  language text not null default 'en-US',
  timezone text not null default 'UTC',
  tone text not null default 'professional',
  allowed_integrations jsonb not null default '[]'::jsonb,
  role_permissions jsonb not null default '{}'::jsonb,
  caption_templates jsonb not null default '[]'::jsonb,
  cta_rules jsonb not null default '[]'::jsonb,
  approval_policy jsonb not null default '{}'::jsonb,
  memory_retention jsonb not null default '{}'::jsonb,
  voice_settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists organization_configurations_updated_idx
  on organization_configurations(updated_at desc);