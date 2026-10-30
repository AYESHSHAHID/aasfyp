import { NextRequest } from "next/server";
import { resourceGet, resourcePost } from "@/lib/api-resource";

export function GET(request: NextRequest) { return resourceGet("communications", request); }
export async function POST(request: NextRequest) { return resourcePost("communications", request); }
