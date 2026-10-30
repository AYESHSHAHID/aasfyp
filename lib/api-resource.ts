import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/postgres";
import { authErrorResponse, recordAudit, requireOrganization, requireRole, type AuthContext } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";

type ResourceName = "tasks" | "calendar" | "communications" | "social";
type ResourceRow = Record<string, unknown>;

const tableByResource: Record<ResourceName, string> = {
  tasks: "tasks",
  calendar: "calendar_events",
  communications: "communications",
  social: "social_posts",
};

async function organizationUuid(slug: string): Promise<string | null> {
  const result = await query<{ id: string }>("select id from organizations where slug = $1 and deleted_at is null", [slug]);
  return result.rows[0]?.id ?? null;
}

async function authorizedOrganization(request: NextRequest): Promise<{ context: AuthContext } | { response: NextResponse }> {
  try {
    return { context: await requireOrganization(request) };
  } catch (error) {
    return { response: authErrorResponse(error) };
  }
}

function metadata(values: Record<string, unknown>, knownFields: Set<string>) {
  return Object.fromEntries(Object.entries(values).filter(([key]) => !knownFields.has(key)));
}

function dateValue(value: unknown, fallback: Date) {
  if (typeof value === "string" && !Number.isNaN(Date.parse(value))) return new Date(value);
  return fallback;
}

function databaseValues(name: ResourceName, values: Record<string, unknown>) {
  const now = new Date();
  if (name === "tasks") {
    const known = new Set(["title", "description", "status", "priority", "dueAt", "completedAt", "metadata", "idempotencyKey"]);
    return {
      columns: ["title", "description", "status", "priority", "due_at", "completed_at", "metadata", "idempotency_key"],
      values: [
        typeof values.title === "string" ? values.title : "Untitled task",
        typeof values.description === "string" ? values.description : "",
        typeof values.status === "string" ? values.status : "todo",
        typeof values.priority === "string" ? values.priority : "normal",
        values.dueAt ?? null,
        values.completedAt ?? null,
        values.metadata ?? metadata(values, known),
        values.idempotencyKey ?? null,
      ],
      known,
    };
  }

  if (name === "calendar") {
    const known = new Set(["title", "description", "startsAt", "endsAt", "location", "timezone", "attendees", "externalId", "idempotencyKey"]);
    const startsAt = dateValue(values.startsAt, now);
    const endsAt = dateValue(values.endsAt, new Date(startsAt.getTime() + 60 * 60 * 1000));
    return {
      columns: ["title", "description", "starts_at", "ends_at", "location", "timezone", "attendees", "external_id", "metadata", "idempotency_key"],
      values: [
        typeof values.title === "string" ? values.title : "Untitled event",
        typeof values.description === "string" ? values.description : "",
        startsAt,
        endsAt,
        values.location ?? null,
        typeof values.timezone === "string" ? values.timezone : "UTC",
        values.attendees ?? [],
        values.externalId ?? null,
        metadata(values, known),
        values.idempotencyKey ?? null,
      ],
      known,
    };
  }

  if (name === "communications") {
    const known = new Set(["channel", "direction", "status", "subject", "body", "recipient", "providerMessageId", "metadata", "idempotencyKey"]);
    return {
      columns: ["channel", "direction", "status", "subject", "body", "recipient", "provider_message_id", "metadata", "idempotency_key"],
      values: [
        typeof values.channel === "string" ? values.channel : "general",
        typeof values.direction === "string" ? values.direction : "inbound",
        typeof values.status === "string" ? values.status : "received",
        values.subject ?? null,
        typeof values.body === "string" ? values.body : typeof values.preview === "string" ? values.preview : "",
        values.recipient ?? null,
        values.providerMessageId ?? null,
        values.metadata ?? metadata(values, known),
        values.idempotencyKey ?? null,
      ],
      known,
    };
  }

  const known = new Set(["platform", "status", "content", "media", "scheduledFor", "publishedAt", "externalId", "metadata", "idempotencyKey"]);
  return {
    columns: ["platform", "status", "content", "media", "scheduled_for", "published_at", "external_id", "idempotency_key"],
    values: [
      typeof values.platform === "string" ? values.platform : "general",
      typeof values.status === "string" ? values.status.toLowerCase() : "draft",
      typeof values.content === "string" ? values.content : typeof values.title === "string" ? values.title : "",
      values.media ?? [],
      values.scheduledFor ?? null,
      values.publishedAt ?? null,
      values.externalId ?? null,
      values.idempotencyKey ?? null,
    ],
    known,
  };
}

function databaseUpdateValues(name: ResourceName, values: Record<string, unknown>) {
  const prepared = databaseValues(name, values);
  const fieldByColumn: Record<string, string> = {
    title: "title",
    description: "description",
    status: "status",
    priority: "priority",
    due_at: "dueAt",
    completed_at: "completedAt",
    starts_at: "startsAt",
    ends_at: "endsAt",
    location: "location",
    timezone: "timezone",
    attendees: "attendees",
    external_id: "externalId",
    channel: "channel",
    direction: "direction",
    subject: "subject",
    body: "body",
    recipient: "recipient",
    provider_message_id: "providerMessageId",
    platform: "platform",
    content: "content",
    media: "media",
    scheduled_for: "scheduledFor",
    published_at: "publishedAt",
    idempotency_key: "idempotencyKey",
  };
  const includesMetadata = Object.prototype.hasOwnProperty.call(values, "metadata") || Object.keys(values).some((key) => !prepared.known.has(key));
  const selected = prepared.columns
    .map((column, index) => ({ column, value: prepared.values[index], field: fieldByColumn[column] }))
    .filter(({ field, column }) => (column === "metadata" ? includesMetadata : field && Object.prototype.hasOwnProperty.call(values, field)));
  return { columns: selected.map(({ column }) => column), values: selected.map(({ value }) => value) };
}

function apiRecord(row: ResourceRow, organizationId: string): ResourceRow {
  const metadataValue = row.metadata && typeof row.metadata === "object" ? row.metadata as ResourceRow : {};
  const result: ResourceRow = {
    ...metadataValue,
    id: row.id,
    organizationId,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  for (const [key, value] of Object.entries(row)) {
    if (["metadata", "organization_id", "created_at", "updated_at", "deleted_at"].includes(key)) continue;
    result[key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase())] = value;
  }
  return result;
}

function databaseError(error: unknown) {
  return error && typeof error === "object" && "code" in error && error.code === "23505"
    ? jsonError("Resource could not be persisted.", 409)
    : jsonError("Database operation failed.", 500);
}

function mutationKey(request: NextRequest, body: Record<string, unknown> | null) {
  return request.headers.get("idempotency-key")?.trim() || (body && requireText(body, "idempotencyKey"));
}

function validateCreate(name: ResourceName, values: Record<string, unknown>) {
  const required = name === "tasks" || name === "calendar" ? "title" : name === "communications" ? "body" : "content";
  return typeof values[required] === "string" && Boolean(values[required].trim())
    ? null
    : jsonError(`${required} is required.`);
}

async function existingByKey(name: ResourceName, organization: string, key: string) {
  const result = await query<ResourceRow>(
    `select * from ${tableByResource[name]} where organization_id = $1 and idempotency_key = $2 and deleted_at is null`,
    [organization, key],
  );
  return result.rows[0] ?? null;
}

export async function resourceGet(name: string, request: NextRequest, id?: string) {
  const secured = await authorizedOrganization(request);
  if ("response" in secured) return secured.response;
  const organizationId = secured.context.organizationSlug;

  try {
    const organization = await organizationUuid(organizationId);
    if (!organization) return jsonError("Organization not found.", 404);
    const table = tableByResource[name];
    const result = id
      ? await query<ResourceRow>(`select * from ${table} where id = $1 and organization_id = $2 and deleted_at is null`, [id, organization])
      : await query<ResourceRow>(`select * from ${table} where organization_id = $1 and deleted_at is null order by created_at desc`, [organization]);
    const rows = result.rows.map((row) => apiRecord(row, organizationId));
    if (id && rows.length === 0) return jsonError("Resource not found.", 404);
    return NextResponse.json({ data: id ? rows[0] : rows });
  } catch (error) {
    return databaseError(error);
  }
}

export async function resourcePost(name: ResourceName, request: NextRequest) {
  let context: AuthContext;
  try {
    context = await requireRole(request, "operator");
  } catch (error) {
    return authErrorResponse(error);
  }
  const organizationId = context.organizationSlug;
  const body = await readJson(request);
  if (!body) return jsonError("Request body must be a JSON object.");
  const idempotencyKey = mutationKey(request, body);
  if (!idempotencyKey) return jsonError("An idempotency key is required.");
  const { organizationId: ignoredOrganizationId, id: ignoredId, createdAt, updatedAt, ...input } = body;
  const values = { ...input, idempotencyKey };
  const validationError = validateCreate(name, values);
  if (validationError) return validationError;
  try {
    const organization = await organizationUuid(organizationId);
    if (!organization) return jsonError("Organization not found.", 404);
    const existing = await existingByKey(name, organization, idempotencyKey);
    if (existing) return NextResponse.json({ data: apiRecord(existing, organizationId) });
    const prepared = databaseValues(name, values);
    const placeholders = prepared.columns.map((_, index) => `$${index + 3}`).join(", ");
    const result = await query<ResourceRow>(
      `insert into ${tableByResource[name]} (organization_id, created_by, ${prepared.columns.join(", ")}) values ($1, $2, ${placeholders}) returning *`,
      [organization, context.userId, ...prepared.values],
    );
    const record = apiRecord(result.rows[0], organizationId);
    await recordAudit(organization, context.userId, `${name}.created`, name, String(record.id), { idempotencyKey }, idempotencyKey);
    return NextResponse.json({ data: record }, { status: 201 });
  } catch (error) {
    return databaseError(error);
  }
}

export async function resourcePatch(name: ResourceName, request: NextRequest, id: string) {
  let context: AuthContext;
  try {
    context = await requireRole(request, "operator");
  } catch (error) {
    return authErrorResponse(error);
  }
  const organizationId = context.organizationSlug;
  const body = await readJson(request);
  if (!body) return jsonError("Request body must be a JSON object.");
  const idempotencyKey = mutationKey(request, body);
  if (!idempotencyKey) return jsonError("An idempotency key is required.");
  const { organizationId: ignoredOrganizationId, id: ignoredId, createdAt, updatedAt, idempotencyKey: ignoredKey, ...values } = body;
  try {
    const organization = await organizationUuid(organizationId);
    if (!organization) return jsonError("Organization not found.", 404);
    const prepared = databaseUpdateValues(name, values);
    const assignments = prepared.columns.map((column, index) => `${column} = $${index + 3}`).join(", ");
    const result = await query<ResourceRow>(
      `update ${tableByResource[name]} set ${assignments}, updated_at = now() where id = $1 and organization_id = $2 and deleted_at is null returning *`,
      [id, organization, ...prepared.values],
    );
    if (!result.rows[0]) return jsonError("Resource not found.", 404);
    const record = apiRecord(result.rows[0], organizationId);
    await recordAudit(organization, context.userId, `${name}.updated`, name, id, { idempotencyKey }, idempotencyKey);
    return NextResponse.json({ data: record });
  } catch (error) {
    return databaseError(error);
  }
}

export async function resourceDelete(name: ResourceName, request: NextRequest, id: string) {
  let context: AuthContext;
  try {
    context = await requireRole(request, "operator");
  } catch (error) {
    return authErrorResponse(error);
  }
  const organizationId = context.organizationSlug;
  const idempotencyKey = mutationKey(request, null);
  if (!idempotencyKey) return jsonError("An idempotency key is required.");
  try {
    const organization = await organizationUuid(organizationId);
    if (!organization) return jsonError("Organization not found.", 404);
    const result = await query<{ id: string }>(
      `update ${tableByResource[name]} set deleted_at = now(), updated_at = now() where id = $1 and organization_id = $2 and deleted_at is null returning id`,
      [id, organization],
    );
    if (!result.rows[0]) return jsonError("Resource not found.", 404);
    await recordAudit(organization, context.userId, `${name}.deleted`, name, id, { idempotencyKey }, idempotencyKey);
    return NextResponse.json({ data: { id, deleted: true } });
  } catch (error) {
    return databaseError(error);
  }
}
