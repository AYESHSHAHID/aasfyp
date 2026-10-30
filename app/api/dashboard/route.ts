import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireOrganization } from "@/lib/auth";
import { getDashboardData } from "@/lib/dashboard-data";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireOrganization(request);
    const dashboard = await getDashboardData(auth.organizationSlug);

    if (!dashboard) {
      return NextResponse.json(
        { error: "Dashboard not found for organization." },
        { status: 404 },
      );
    }

    return NextResponse.json({ data: dashboard });
  } catch (error) {
    return authErrorResponse(error);
  }
}
