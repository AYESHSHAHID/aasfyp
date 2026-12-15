import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/postgres";
import { authErrorResponse, requireOrganization, requireRole, recordAudit } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";

/** GET /api/integrations - List all connected social & provider accounts */
export async function GET(request: NextRequest) {
  let auth;
  try {
    auth = await requireOrganization(request);
  } catch (error) {
    return authErrorResponse(error);
  }

  try {
    const result = await query(
      `select id, provider, account_name as "accountName", external_account_id as "externalAccountId", 
              status, last_synced_at as "lastSyncedAt", created_at as "createdAt"
       from integration_accounts 
       where organization_id = $1 and deleted_at is null 
       order by created_at desc`,
      [auth.organizationId]
    );

    return NextResponse.json({ data: result.rows });
  } catch (error) {
    console.error("[integrations] fetch error:", error);
    return jsonError("Could not fetch integrations.", 500);
  }
}

/** POST /api/integrations - Connect / authorize a real connector */
export async function POST(request: NextRequest) {
  let auth;
  try {
    auth = await requireRole(request, "admin");
  } catch (error) {
    return authErrorResponse(error);
  }

  const body = await readJson(request);
  if (!body) return jsonError("JSON body is required.");

  const provider = requireText(body, "provider");
  const accountName = requireText(body, "accountName") || "Connected Account";
  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  const externalAccountId = typeof body.externalAccountId === "string" && body.externalAccountId.trim() 
    ? body.externalAccountId.trim() 
    : `${provider}_${Date.now()}`;

  if (!provider) return jsonError("Provider is required (e.g. instagram, youtube, twitter, linkedin).");

  try {
    const result = await query(
      `insert into integration_accounts (
         organization_id, created_by, provider, account_name, external_account_id, credentials, status, last_synced_at
       ) values ($1, $2, $3, $4, $5, $6, 'active', now())
       on conflict (organization_id, provider, external_account_id)
       do update set account_name = excluded.account_name, credentials = excluded.credentials, status = 'active', updated_at = now(), last_synced_at = now()
       returning id, provider, account_name as "accountName", status, last_synced_at as "lastSyncedAt"`,
      [
        auth.organizationId,
        auth.userId,
        provider.toLowerCase(),
        accountName,
        externalAccountId,
        JSON.stringify({ apiKey: apiKey || null, connectedAt: new Date().toISOString() }),
      ]
    );

    await recordAudit(
      auth.organizationId,
      auth.userId,
      "integration.connected",
      "integration_account",
      result.rows[0].id,
      { provider, accountName }
    ).catch(() => undefined);

    return NextResponse.json({ data: result.rows[0] }, { status: 201 });
  } catch (error) {
    console.error("[integrations] connect error:", error);
    return jsonError("Failed to connect integration.", 500);
  }
}

/** DELETE /api/integrations - Disconnect an account */
export async function DELETE(request: NextRequest) {
  let auth;
  try {
    auth = await requireOrganization(request);
  } catch (error) {
    return authErrorResponse(error);
  }

  const body = await readJson(request);
  const id = body && requireText(body, "id");
  if (!id) return jsonError("id is required to disconnect integration.");

  try {
    await query(
      `update integration_accounts set status = 'disconnected', deleted_at = now() where id = $1 and organization_id = $2`,
      [id, auth.organizationId]
    );

    await recordAudit(
      auth.organizationId,
      auth.userId,
      "integration.disconnected",
      "integration_account",
      id,
      {}
    ).catch(() => undefined);

    return NextResponse.json({ data: { disconnected: true } });
  } catch (error) {
    console.error("[integrations] disconnect error:", error);
    return jsonError("Failed to disconnect integration.", 500);
  }
}

