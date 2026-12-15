import { NextRequest } from "next/server";
import { resourceDelete, resourceGet, resourcePatch } from "@/lib/api-resource";

type Context = { params: Promise<{ id: string }> };
export async function GET(request: NextRequest, { params }: Context) {
  const { id } = await params;
  return resourceGet("tasks", request, id);
}
export async function PATCH(request: NextRequest, { params }: Context) {
  const { id } = await params;
  return resourcePatch("tasks", request, id);
}
export async function DELETE(request: NextRequest, { params }: Context) {
  const { id } = await params;
  return resourceDelete("tasks", request, id);
}
