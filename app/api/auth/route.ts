import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, createSession, destroySession, getAuth, hashPassword, recordAudit, setSessionCookie, verifyPassword } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";
import { query } from "@/lib/postgres";

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuth(request);
    return NextResponse.json({ data: { authenticated: Boolean(auth), user: auth ? { id: auth.userId, email: auth.email, name: auth.displayName, role: auth.role } : null, organization: auth ? { id: auth.organizationId, slug: auth.organizationSlug, name: auth.organizationName } : null } });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await readJson(request);
    const email = body && requireText(body, "email")?.toLowerCase();
    const password = body && requireText(body, "password");
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 8 || password.length > 1024) {
      return jsonError("A valid email and a password between 8 and 1024 characters are required.");
    }
    const mode = body && requireText(body, "mode");
    if (mode === "register") {
      const displayName = requireText(body, "name") ?? email;
      const organizationName = requireText(body, "organizationName") ?? `${displayName}'s Organization`;
      const organizationSlug = `${email.split("@")[0].replace(/[^a-z0-9]+/g, "-")}-${randomSuffix()}`;
      const passwordHash = await hashPassword(password);
      const result = await query<{ user_id: string; organization_id: string }>(
        `with new_user as (insert into users (email, display_name, password_hash) values ($1, $2, $3) returning id),
              new_org as (insert into organizations (slug, name) values ($4, $5) returning id),
              standard_roles as (insert into roles (organization_id, name, description)
                select new_org.id, role_definition.name, role_definition.description
                  from new_org cross join (values
                    ('owner', 'Organization owner'),
                    ('admin', 'Organization administrator'),
                    ('operator', 'Organization operator'),
                    ('viewer', 'Read-only organization member')
                  ) as role_definition(name, description)
                returning id, organization_id, name),
              membership as (insert into organization_memberships (organization_id, user_id, role_id)
                select standard_roles.organization_id, new_user.id, standard_roles.id
                  from standard_roles cross join new_user where standard_roles.name = 'owner'
                returning user_id, organization_id)
         select user_id, organization_id from membership`,
        [email, displayName, passwordHash, organizationSlug, organizationName],
      );
      const created = result.rows[0];
      const token = await createSession(created.user_id, created.organization_id);
      await recordAudit(created.organization_id, created.user_id, "auth.register", "user", created.user_id);
      const response = NextResponse.json({ data: { authenticated: true, userId: created.user_id } }, { status: 201 });
      setSessionCookie(response, token);
      return response;
    }
    const result = await query<{ id: string; password_hash: string; organization_id: string }>(
      `select u.id, u.password_hash, m.organization_id from users u join organization_memberships m on m.user_id = u.id and m.status = 'active' and m.deleted_at is null where lower(u.email) = $1 and u.deleted_at is null order by m.created_at limit 1`,
      [email],
    );
    const user = result.rows[0];
    if (!user || !user.password_hash || !(await verifyPassword(password, user.password_hash))) return jsonError("Invalid email or password.", 401);
    const token = await createSession(user.id, user.organization_id);
    await recordAudit(user.organization_id, user.id, "auth.login", "session", null);
    const response = NextResponse.json({ data: { authenticated: true, userId: user.id } });
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "23505") {
      return jsonError("An account with this email or organization already exists.", 409);
    }
    return authErrorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await getAuth(request);
    const token = request.cookies.get("aas_session")?.value;
    await destroySession(token);
    if (auth) await recordAudit(auth.organizationId, auth.userId, "auth.logout", "session", auth.sessionId);
    const response = NextResponse.json({ data: { authenticated: false } });
    response.cookies.delete("aas_session");
    return response;
  } catch (error) {
    return authErrorResponse(error);
  }
}

function randomSuffix() {
  return Math.random().toString(36).slice(2, 8);
}
