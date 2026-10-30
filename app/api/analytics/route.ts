
import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, recordAudit, requireOrganization, requireRole } from "@/lib/auth";
import { jsonError, readJson, requireText } from "@/lib/api-utils";
import { query } from "@/lib/postgres";

async function organizationUuid(slug: string) {
	const result = await query<{ id: string }>("select id from organizations where slug = $1 and deleted_at is null", [slug]);
	return result.rows[0]?.id ?? null;
}

export async function GET(request: NextRequest) {
	try {
		const auth = await requireOrganization(request);
		const organization = await organizationUuid(auth.organizationSlug);
		if (!organization) return jsonError("Organization not found.", 404);
		const [tasks, communications, social, voice] = await Promise.all([
			query<{ total: string; completed: string }>("select count(*) as total, count(*) filter (where status = 'done') as completed from tasks where organization_id = $1 and deleted_at is null", [organization]),
			query<{ total: string }>("select count(*) as total from communications where organization_id = $1 and deleted_at is null", [organization]),
			query<{ total: string; published: string }>("select count(*) as total, count(*) filter (where status = 'published') as published from social_posts where organization_id = $1 and deleted_at is null", [organization]),
			query<{ total: string; queued: string }>("select count(*) as total, count(*) filter (where status in ('queued', 'running')) as queued from automation_runs where organization_id = $1", [organization]),
		]);
		const timeline = await query<{ day: string; tasks: string; communications: string; social: string; calendar: string }>(
			`with days as (
			   select generate_series(current_date - interval '6 days', current_date, interval '1 day')::date as day
			 ), activity as (
			   select created_at::date as day, 'tasks' as kind, count(*)::int as total from tasks
			    where organization_id = $1 and deleted_at is null and created_at >= current_date - interval '6 days' group by created_at::date
			   union all
			   select created_at::date, 'communications', count(*)::int from communications
			    where organization_id = $1 and deleted_at is null and created_at >= current_date - interval '6 days' group by created_at::date
			   union all
			   select created_at::date, 'social', count(*)::int from social_posts
			    where organization_id = $1 and deleted_at is null and created_at >= current_date - interval '6 days' group by created_at::date
			   union all
			   select created_at::date, 'calendar', count(*)::int from calendar_events
			    where organization_id = $1 and deleted_at is null and created_at >= current_date - interval '6 days' group by created_at::date
			 )
			 select to_char(days.day, 'Dy') as day,
			        coalesce(sum(activity.total) filter (where activity.kind = 'tasks'), 0)::text as tasks,
			        coalesce(sum(activity.total) filter (where activity.kind = 'communications'), 0)::text as communications,
			        coalesce(sum(activity.total) filter (where activity.kind = 'social'), 0)::text as social,
			        coalesce(sum(activity.total) filter (where activity.kind = 'calendar'), 0)::text as calendar
			   from days left join activity on activity.day = days.day
			  group by days.day order by days.day`,
			[organization],
		);
		return NextResponse.json({ data: { organizationId: auth.organizationSlug, tasks: tasks.rows[0], communications: communications.rows[0], social: social.rows[0], voice: voice.rows[0], timeline: timeline.rows } });
	} catch (error) {
		return authErrorResponse(error);
	}
}

export async function POST(request: NextRequest) {
	try {
		const auth = await requireRole(request, "operator");
		const body = await readJson(request);
		const idempotencyKey = request.headers.get("idempotency-key")?.trim() || (body && requireText(body, "idempotencyKey"));
		if (!body || !idempotencyKey) return jsonError("A JSON body and idempotency key are required.");
		const organization = await organizationUuid(auth.organizationSlug);
		if (!organization) return jsonError("Organization not found.", 404);
		const existing = await query("select * from analytics_snapshots where organization_id = $1 and idempotency_key = $2 and deleted_at is null", [organization, idempotencyKey]);
		if (existing.rows[0]) return NextResponse.json({ data: existing.rows[0] });
		const snapshot = await query(
			"insert into analytics_snapshots (organization_id, created_by, name, data, idempotency_key) values ($1, $2, $3, $4::jsonb, $5) returning *",
			[organization, auth.userId, requireText(body, "name") ?? "executive-overview", JSON.stringify(body.data && typeof body.data === "object" ? body.data : {}), idempotencyKey],
		);
		const record = snapshot.rows[0];
		await recordAudit(organization, auth.userId, "analytics.created", "analytics_snapshot", record.id, { idempotencyKey }, idempotencyKey);
		return NextResponse.json({ data: record }, { status: 201 });
	} catch (error) {
		return authErrorResponse(error);
	}
}
