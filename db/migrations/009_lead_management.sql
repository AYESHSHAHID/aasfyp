-- ============================================================
-- Migration 009: Lead Management & MCP Integration
-- ============================================================
-- Adds crm_leads table for enterprise BANT/MEDDIC tracking and
-- mcp_servers table for dynamic Model Context Protocol connectivity.
-- ============================================================

-- 1. CRM Leads Table
CREATE TABLE IF NOT EXISTS crm_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text,
  company text,
  role text,
  phone text,
  stage text NOT NULL DEFAULT 'new'
    CHECK (stage IN ('new', 'contacted', 'qualified', 'proposal', 'negotiation', 'won', 'lost')),
  score integer DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  deal_value numeric(12, 2) DEFAULT 0.00,
  bant_budget text,
  bant_authority text,
  bant_need text,
  bant_timeline text,
  qualification_notes text,
  assigned_to text,
  metadata jsonb DEFAULT '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS crm_leads_org_stage_idx
  ON crm_leads (organization_id, stage, score DESC);

CREATE INDEX IF NOT EXISTS crm_leads_email_idx
  ON crm_leads (organization_id, email)
  WHERE deleted_at IS NULL;

-- 2. MCP Servers Table (Model Context Protocol registry)
CREATE TABLE IF NOT EXISTS mcp_servers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  endpoint text NOT NULL,
  transport text NOT NULL DEFAULT 'http' CHECK (transport IN ('http', 'sse', 'stdio')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'degraded', 'offline')),
  capabilities jsonb DEFAULT '{"tools": true, "resources": false, "prompts": false}'::jsonb,
  headers jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(organization_id, name)
);

CREATE INDEX IF NOT EXISTS mcp_servers_org_idx
  ON mcp_servers (organization_id, status);

-- Seed initial popular enterprise MCP presets if not exist
INSERT INTO mcp_servers (id, organization_id, name, endpoint, transport, status, capabilities)
SELECT
  gen_random_uuid(),
  id,
  'hubspot-crm',
  'https://mcp.hubspot.internal/v1',
  'http',
  'active',
  '{"tools": ["create_contact", "update_deal_stage", "list_pipelines", "sync_engagement"]}'::jsonb
FROM organizations
ON CONFLICT (organization_id, name) DO NOTHING;

INSERT INTO mcp_servers (id, organization_id, name, endpoint, transport, status, capabilities)
SELECT
  gen_random_uuid(),
  id,
  'apollo-enrichment',
  'https://mcp.apollo.internal/v1',
  'http',
  'active',
  '{"tools": ["enrich_person", "enrich_company", "lookup_work_email"]}'::jsonb
FROM organizations
ON CONFLICT (organization_id, name) DO NOTHING;

INSERT INTO mcp_servers (id, organization_id, name, endpoint, transport, status, capabilities)
SELECT
  gen_random_uuid(),
  id,
  'salesforce-crm',
  'https://mcp.salesforce.internal/v1',
  'http',
  'active',
  '{"tools": ["upsert_lead", "query_opportunities", "convert_lead"]}'::jsonb
FROM organizations
ON CONFLICT (organization_id, name) DO NOTHING;

