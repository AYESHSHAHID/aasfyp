import { NextRequest } from "next/server";
import { resourceDelete, resourceGet, resourcePatch } from "@/lib/api-resource";

type Context = { params: { id: string } };
export function GET(request: NextRequest, { params }: Context) { return resourceGet("communications", request, params.id); }
export async function PATCH(request: NextRequest, { params }: Context) { return resourcePatch("communications", request, params.id); }
export function DELETE(request: NextRequest, { params }: Context) { return resourceDelete("communications", request, params.id); }
