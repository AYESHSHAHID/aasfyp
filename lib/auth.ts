import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/postgres";

const scrypt = promisify(scryptCallback);
const SESSION_COOKIE = "aas_session";
const SESSION_TTL_DAYS = 30;
const roleRank = { viewer: 1, operator: 2, admin: 3, owner: 4 } as const;
export type Role = keyof typeof roleRank;

export type AuthContext = {
  userId: string;
  email: string;
  displayName: string;
  sessionId: string;
  organizationId: string;
  organizationSlug: string;
  organizationName: string;
  role: Role;
};

export class AuthError extends Error {
  constructor(public readonly status: 401 | 403, message: string) {
    super(message);
  }
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt:${salt}:${derivedKey.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [, salt, encodedKey] = stored.split(":");
  if (!salt || !encodedKey) return false;
  const expected = Buffer.from(encodedKey, "hex");
  const actual = (await scrypt(password, salt, expected.length)) as Buffer;
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function createSession(userId: string, organizationId: string) {
  const token = randomBytes(32).toString("base64url");
  await query(
    "insert into sessions (user_id, organization_id, token_hash, expires_at) values ($1, $2, $3, now() + $4::interval)",
    [userId, organizationId, tokenHash(token), `${SESSION_TTL_DAYS} days`],
  );
  return token;
}

export async function destroySession(token: string | undefined) {
  if (!token) return;
  await query("update sessions set deleted_at = now(), updated_at = now() where token_hash = $1 and deleted_at is null", [tokenHash(token)]);
}

async function contextForToken(token: string | undefined): Promise<AuthContext | null> {
  if (!token) return null;
  const result = await query<AuthContext>(
    `select s.id as "sessionId", u.id as "userId", u.email, u.display_name as "displayName",
            o.id as "organizationId", o.slug as "organizationSlug", o.name as "organizationName",
            r.name as role
       from sessions s
       join users u on u.id = s.user_id and u.deleted_at is null
       join organizations o on o.id = s.organization_id and o.deleted_at is null
       join organization_memberships m on m.organization_id = s.organization_id and m.user_id = s.user_id
            and m.status = 'active' and m.deleted_at is null
       join roles r on r.id = m.role_id and r.deleted_at is null
      where s.token_hash = $1 and s.expires_at > now() and s.deleted_at is null`,
    [tokenHash(token)],
  );
  const context = result.rows[0];
  if (context) await query("update sessions set last_seen_at = now(), updated_at = now() where id = $1", [context.sessionId]);
  return context ?? null;
}

export async function getAuth(request?: NextRequest) {
  const cookieStore = await cookies();
  return contextForToken(request?.cookies.get(SESSION_COOKIE)?.value ?? cookieStore.get(SESSION_COOKIE)?.value);
}

export async function requireAuth(request?: NextRequest) {
  const context = await getAuth(request);
  if (!context) throw new AuthError(401, "Authentication required.");
  return context;
}

export async function requireOrganization(request: NextRequest) {
  return requireAuth(request);
}

export async function requireRole(request: NextRequest, minimum: Role) {
  const context = await requireOrganization(request);
  if (!(context.role in roleRank) || roleRank[context.role] < roleRank[minimum]) {
    await recordAudit(context.organizationId, context.userId, "access.denied", "authorization", null, { requiredRole: minimum });
    throw new AuthError(403, "Insufficient organization permissions.");
  }
  return context;
}

export async function recordAudit(
  organizationId: string,
  actorId: string,
  action: string,
  resourceType: string,
  resourceId?: string | null,
  metadata: Record<string, unknown> = {},
  idempotencyKey?: string | null,
) {
  await query(
    "insert into audit_events (organization_id, actor_id, action, resource_type, resource_id, metadata, idempotency_key) values ($1, $2, $3, $4, $5, $6, $7)",
    [organizationId, actorId, action, resourceType, resourceId ?? null, metadata, idempotencyKey ?? null],
  );
}

export function authErrorResponse(error: unknown) {
  if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
  return NextResponse.json({ error: "Authentication service unavailable." }, { status: 503 });
}

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
    path: "/",
  });
}