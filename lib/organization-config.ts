import { query } from "@/lib/postgres";

export type OrganizationConfig = {
  brandName: string;
  logoUrl: string;
  language: string;
  timezone: string;
  tone: string;
  allowedIntegrations: unknown[];
  rolePermissions: Record<string, unknown>;
  captionTemplates: unknown[];
  ctaRules: unknown[];
  approvalPolicy: Record<string, unknown>;
  memoryRetention: Record<string, unknown>;
  voiceSettings: Record<string, unknown>;
};

export const defaultOrganizationConfig: OrganizationConfig = {
  brandName: "",
  logoUrl: "",
  language: "en-US",
  timezone: "UTC",
  tone: "professional",
  allowedIntegrations: [],
  rolePermissions: {},
  captionTemplates: [],
  ctaRules: [],
  approvalPolicy: { requireApprovalForPublishing: true, requireApprovalForExternalMessages: true },
  memoryRetention: { mode: "forever", days: null },
  voiceSettings: { enabled: true, language: "en-US", requireConfirmation: true },
};

type ConfigRow = {
  brandName: string; logoUrl: string; language: string; timezone: string; tone: string;
  allowedIntegrations: unknown[]; rolePermissions: Record<string, unknown>;
  captionTemplates: unknown[]; ctaRules: unknown[]; approvalPolicy: Record<string, unknown>;
  memoryRetention: Record<string, unknown>; voiceSettings: Record<string, unknown>;
};

function rowConfig(row?: ConfigRow): OrganizationConfig {
  return row ? { ...defaultOrganizationConfig, ...row } : defaultOrganizationConfig;
}

export async function readOrganizationConfig(organizationId: string) {
  const result = await query<ConfigRow>(
    `select brand_name as "brandName", logo_url as "logoUrl", language, timezone, tone,
            allowed_integrations as "allowedIntegrations", role_permissions as "rolePermissions",
            caption_templates as "captionTemplates", cta_rules as "ctaRules",
            approval_policy as "approvalPolicy", memory_retention as "memoryRetention",
            voice_settings as "voiceSettings"
       from organization_configurations where organization_id = $1`,
    [organizationId],
  );
  return rowConfig(result.rows[0]);
}

export async function writeOrganizationConfig(organizationId: string, patch: Partial<OrganizationConfig>) {
  const current = await readOrganizationConfig(organizationId);
  const next = { ...current, ...patch };
  const result = await query<ConfigRow>(
    `insert into organization_configurations
       (organization_id, brand_name, logo_url, language, timezone, tone, allowed_integrations,
        role_permissions, caption_templates, cta_rules, approval_policy, memory_retention, voice_settings, updated_at)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb, $12::jsonb, $13::jsonb, now())
     on conflict (organization_id) do update set brand_name = excluded.brand_name, logo_url = excluded.logo_url,
       language = excluded.language, timezone = excluded.timezone, tone = excluded.tone,
       allowed_integrations = excluded.allowed_integrations, role_permissions = excluded.role_permissions,
       caption_templates = excluded.caption_templates, cta_rules = excluded.cta_rules,
       approval_policy = excluded.approval_policy, memory_retention = excluded.memory_retention,
       voice_settings = excluded.voice_settings, updated_at = now()
     returning brand_name as "brandName", logo_url as "logoUrl", language, timezone, tone,
       allowed_integrations as "allowedIntegrations", role_permissions as "rolePermissions",
       caption_templates as "captionTemplates", cta_rules as "ctaRules",
       approval_policy as "approvalPolicy", memory_retention as "memoryRetention",
       voice_settings as "voiceSettings"`,
    [organizationId, next.brandName, next.logoUrl, next.language, next.timezone, next.tone,
      JSON.stringify(next.allowedIntegrations), JSON.stringify(next.rolePermissions), JSON.stringify(next.captionTemplates),
      JSON.stringify(next.ctaRules), JSON.stringify(next.approvalPolicy), JSON.stringify(next.memoryRetention), JSON.stringify(next.voiceSettings)],
  );
  return rowConfig(result.rows[0]);
}

export function validateOrganizationConfig(patch: Record<string, unknown>) {
  const textFields = ["brandName", "logoUrl", "language", "timezone", "tone"];
  for (const field of textFields) if (field in patch && typeof patch[field] !== "string") return `${field} must be text.`;
  const arrayFields = ["allowedIntegrations", "captionTemplates", "ctaRules"];
  for (const field of arrayFields) if (field in patch && !Array.isArray(patch[field])) return `${field} must be an array.`;
  const objectFields = ["rolePermissions", "approvalPolicy", "memoryRetention", "voiceSettings"];
  for (const field of objectFields) if (field in patch && (!patch[field] || typeof patch[field] !== "object" || Array.isArray(patch[field]))) return `${field} must be an object.`;
  return null;
}