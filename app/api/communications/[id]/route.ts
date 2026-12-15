import { NextRequest } from "next/server";
import { resourceDelete, resourceGet, resourcePatch } from "@/lib/api-resource";

type Context = { params: Promise<{ id: string }> };
export async function GET(request: NextRequest, { params }: Context) {
  const { id } = await params;
  return resourceGet("communications", request, id);
}
export async function PATCH(request: NextRequest, { params }: Context) {
  const { id } = await params;
  return resourcePatch("communications", request, id);
}
export async function DELETE(request: NextRequest, { params }: Context) {
  const { id } = await params;
  return resourceDelete("communications", request, id);
}
