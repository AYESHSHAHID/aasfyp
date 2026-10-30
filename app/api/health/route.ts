import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "aas-api",
    timestamp: new Date().toISOString(),
  });
}
