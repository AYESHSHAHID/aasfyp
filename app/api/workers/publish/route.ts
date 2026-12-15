/**
 * POST /api/workers/publish
 * ----------------------------
 * Internal webhook trigger for the publish worker.
 * Secured with WORKER_SECRET header - never expose publicly.
 *
 * Can be called by:
 *   - n8n cron every 60 seconds
 *   - Vercel Cron (vercel.json "crons" key)
 *   - Manual curl for testing
 *
 * Returns the worker result JSON.
 */

import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual, createHash } from "node:crypto";
import { runPublishWorker } from "@/lib/workers/publish-worker";

// AAS-07: fail-closed when WORKER_SECRET is unset or empty.
// Never compare secrets with === (timing side-channel).
// Hash both sides with SHA-256 so timingSafeEqual always receives
// equal-length 32-byte buffers regardless of input length.

const RAW_SECRET = process.env.WORKER_SECRET ?? "";

function hashSecret(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function isValidWorkerSecret(provided: string): boolean {
  // Fail-closed: empty configured secret means every request is rejected.
  if (RAW_SECRET.length === 0) return false;
  const expected = hashSecret(RAW_SECRET);
  const actual   = hashSecret(provided);
  return timingSafeEqual(expected, actual);
}

export async function POST(request: NextRequest) {
  // -- Auth: timing-safe WORKER_SECRET check -----------------------------------
  const authHeader = request.headers.get("x-worker-secret") ?? "";
  if (!isValidWorkerSecret(authHeader)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await runPublishWorker();
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    // AAS-09: do not leak internal error details to callers.
    console.error("[publish-worker] unhandled error:", err);
    return NextResponse.json({ error: "Worker failed. Check server logs." }, { status: 500 });
  }
}
