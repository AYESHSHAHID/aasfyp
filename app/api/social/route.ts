/**
 * /api/social  &  /api/social/publish
 * ─────────────────────────────────────
 * GET  /api/social          – list social posts (DB-backed)
 * POST /api/social          – create a draft social post (DB-backed)
 * POST /api/social/publish  – publishing is disabled until per-organization
 *                             OAuth connections and encrypted tokens exist
 */

import { NextRequest } from "next/server";
import { resourceGet, resourcePost } from "@/lib/api-resource";

/** GET /api/social — list all social posts */
export function GET(request: NextRequest) {
  return resourceGet("social", request);
}

/** POST /api/social — create a draft post */
export async function POST(request: NextRequest) {
  return resourcePost("social", request);
}
