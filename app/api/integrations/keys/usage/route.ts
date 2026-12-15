import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireOrganization } from "@/lib/auth";
import { getUsageSummary } from "@/lib/ai/inference-engine";

export async function GET(request: NextRequest) {
  let auth;
  try { auth = await requireOrganization(request); }
  catch (error) { return authErrorResponse(error); }

  const sinceParam = request.nextUrl.searchParams.get("since");
  const since = sinceParam ? new Date(sinceParam) : undefined;

  const summary = await getUsageSummary(auth.organizationId, since);
  return NextResponse.json({ data: summary });
}
