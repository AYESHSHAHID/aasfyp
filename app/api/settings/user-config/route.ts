import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireOrganization } from "@/lib/auth";
import { readUserConfig, writeUserConfig, publicConfig } from "@/lib/user-config";

// GET — return redacted config (secrets replaced with "********")
export async function GET(request: NextRequest) {
  try { await requireOrganization(request); }
  catch (error) { return authErrorResponse(error); }

  const cfg = await readUserConfig();
  return NextResponse.json({ data: publicConfig(cfg) });
}

// PUT — merge patch into user.config.json
export async function PUT(request: NextRequest) {
  let auth;
  try { auth = await requireOrganization(request); }
  catch (error) { return authErrorResponse(error); }

  if (!["owner", "admin"].includes(auth.role)) {
    return NextResponse.json({ error: "Only owners and admins can change connector settings." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }

  const next = await writeUserConfig(body as never);
  return NextResponse.json({ data: publicConfig(next) });
}
