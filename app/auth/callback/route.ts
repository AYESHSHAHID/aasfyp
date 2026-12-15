import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { query } from "@/lib/postgres";
import { createSession, setSessionCookie } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next") ?? "/?view=workspace";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data?.user) {
      const email = data.user.email?.toLowerCase();
      const displayName =
        data.user.user_metadata?.full_name ??
        data.user.user_metadata?.name ??
        email?.split("@")[0] ??
        "Google User";

      if (email) {
        try {
          // Check if user already exists in AAS internal schema
          const userResult = await query<{ id: string }>(
            `select id from users where lower(email) = $1 and deleted_at is null limit 1`,
            [email]
          );

          let userId: string;
          let organizationId: string;

          if (userResult.rows[0]) {
            userId = userResult.rows[0].id;
            // Find or create active organization membership
            const membershipResult = await query<{ organization_id: string }>(
              `select organization_id 
                 from organization_memberships 
                where user_id = $1 and status = 'active' and deleted_at is null 
                order by created_at limit 1`,
              [userId]
            );

            if (membershipResult.rows[0]) {
              organizationId = membershipResult.rows[0].organization_id;
            } else {
              // Provision a default organization for existing user without membership
              const organizationSlug = `${email.split("@")[0].replace(/[^a-z0-9]+/g, "-")}-${Math.random().toString(36).slice(2, 8)}`;
              const organizationName = `${displayName}'s Workspace`;
              const createdOrg = await query<{ organization_id: string }>(
                `with new_org as (insert into organizations (slug, name) values ($1, $2) returning id),
                      standard_roles as (insert into roles (organization_id, name, description)
                        select new_org.id, r.name, r.description
                          from new_org cross join (values
                            ('owner', 'Organization owner'),
                            ('admin', 'Organization administrator'),
                            ('operator', 'Organization operator'),
                            ('viewer', 'Read-only organization member')
                          ) as r(name, description)
                        returning id, organization_id, name),
                      membership as (insert into organization_memberships (organization_id, user_id, role_id)
                        select standard_roles.organization_id, $3, standard_roles.id
                          from standard_roles where standard_roles.name = 'owner'
                        returning user_id, organization_id)
                 select organization_id from membership`,
                [organizationSlug, organizationName, userId]
              );
              organizationId = createdOrg.rows[0].organization_id;
            }
          } else {
            // Provision brand new user and default organization
            const organizationSlug = `${email.split("@")[0].replace(/[^a-z0-9]+/g, "-")}-${Math.random().toString(36).slice(2, 8)}`;
            const organizationName = `${displayName}'s Workspace`;
            const randomPasswordHash = `oauth:google:${data.user.id}`;

            const created = await query<{ user_id: string; organization_id: string }>(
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
              [email, displayName, randomPasswordHash, organizationSlug, organizationName]
            );

            userId = created.rows[0].user_id;
            organizationId = created.rows[0].organization_id;
          }

          // Create standard AAS session cookie
          const token = await createSession(userId, organizationId);
          const response = NextResponse.redirect(new URL(next, requestUrl.origin));
          setSessionCookie(response, token);
          return response;
        } catch (dbError) {
          console.error("AAS OAuth session provisioning error:", dbError);
          return NextResponse.redirect(
            new URL(`/?view=workspace&error=${encodeURIComponent(dbError instanceof Error ? dbError.message : "provisioning_failed")}`, requestUrl.origin)
          );
        }
      }

      return NextResponse.redirect(new URL(next, requestUrl.origin));
    }
  }

  // Return the user to login with an error query if code exchange failed
  return NextResponse.redirect(new URL("/?view=workspace&error=google_auth_failed", requestUrl.origin));
}
