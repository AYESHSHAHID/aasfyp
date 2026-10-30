import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireOrganization, requireRole } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/api-utils";
import { readOrganizationConfig, validateOrganizationConfig, writeOrganizationConfig } from "@/lib/organization-config";

export const dynamic = "force-dynamic";

const writableFields = new Set([
  "brandName", "logoUrl", "language", "timezone", "tone", "allowedIntegrations", "rolePermissions",
  "captionTemplates", "ctaRules", "approvalPolicy", "memoryRetention", "voiceSettings",
]);

function organizationPatch(body: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(body).filter(([key]) => writableFields.has(key)));
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireOrganization(request);
    const config = await readOrganizationConfig(auth.organizationId);
    return NextResponse.json({ data: { organizationId: auth.organizationSlug, config } });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireRole(request, "admin");
    const body = await readJson(request);
    if (!body) return jsonError("Configuration must be a JSON object.");
    const patch = organizationPatch(body);
    const validationError = validateOrganizationConfig(patch);
    if (validationError) return jsonError(validationError);
    const config = await writeOrganizationConfig(auth.organizationId, patch);
    await recordAudit(auth.organizationId, auth.userId, "organization_config.updated", "organization_configuration", auth.organizationId, { fields: Object.keys(patch) });
    return NextResponse.json({ data: { organizationId: auth.organizationSlug, config } });
  } catch (error) {
    return authErrorResponse(error);
  }
}
