import { query } from "@/lib/postgres";

export interface DashboardData {
  organizationId: string;
  schedule: Array<{ time: string; title: string; location?: string; active?: boolean }>;
  insights: Array<{ message: string; action: string }>;
  taskLoad: { remaining: number; completionPercent: number };
  priorityCommunications: Array<{ initials: string; sender: string; age: string; preview: string }>;
  nextUp: { month: string; day: string; title: string; time: string } | null;
  contentPipeline: Array<{ title: string; status: "Drafting" | "Scheduled" }>;
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

function age(value: string) {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 60000));
  return minutes < 60 ? `${minutes}m ago` : `${Math.round(minutes / 60)}h ago`;
}

export async function getDashboardData(organizationSlug: string): Promise<DashboardData | null> {
  const organization = await query<{ id: string }>("select id from organizations where slug = $1 and deleted_at is null", [organizationSlug]);
  const organizationId = organization.rows[0]?.id;
  if (!organizationId) return null;
  const [schedule, taskLoad, communications, nextEvent, pipeline] = await Promise.all([
    query<{ starts_at: string; title: string; location: string | null }>("select starts_at, title, location from calendar_events where organization_id = $1 and deleted_at is null and starts_at >= now() order by starts_at limit 5", [organizationId]),
    query<{ remaining: string; completed: string; total: string }>("select count(*) filter (where status <> 'done') as remaining, count(*) filter (where status = 'done') as completed, count(*) as total from tasks where organization_id = $1 and deleted_at is null", [organizationId]),
    query<{ sender: string | null; body: string; created_at: string }>("select coalesce(metadata->>'senderName', recipient, channel) as sender, body, created_at from communications where organization_id = $1 and deleted_at is null order by created_at desc limit 5", [organizationId]),
    query<{ starts_at: string; title: string; location: string | null }>("select starts_at, title, location from calendar_events where organization_id = $1 and deleted_at is null and starts_at >= now() order by starts_at limit 1", [organizationId]),
    query<{ title: string; status: string }>("select content as title, status from social_posts where organization_id = $1 and deleted_at is null order by created_at desc limit 5", [organizationId]),
  ]);
  const totals = taskLoad.rows[0] ?? { remaining: "0", completed: "0", total: "0" };
  const total = Number(totals.total);
  const upcoming = nextEvent.rows[0];
  return {
    organizationId: organizationSlug,
    schedule: schedule.rows.map((item, index) => ({ time: formatTime(item.starts_at), title: item.title, location: item.location ?? undefined, active: index === 0 })),
    insights: communications.rows.length ? [{ message: `${communications.rows.length} recent communication${communications.rows.length === 1 ? "" : "s"} recorded.`, action: "Review" }] : [],
    taskLoad: { remaining: Number(totals.remaining), completionPercent: total ? Math.round((Number(totals.completed) / total) * 100) : 0 },
    priorityCommunications: communications.rows.map((item) => ({ initials: (item.sender ?? "A").slice(0, 2).toUpperCase(), sender: item.sender ?? "Unknown", age: age(item.created_at), preview: item.body })),
    nextUp: upcoming ? { month: new Intl.DateTimeFormat("en-US", { month: "short" }).format(new Date(upcoming.starts_at)).toUpperCase(), day: new Intl.DateTimeFormat("en-US", { day: "2-digit" }).format(new Date(upcoming.starts_at)), title: upcoming.title, time: `${formatTime(upcoming.starts_at)}${upcoming.location ? ` • ${upcoming.location}` : ""}` } : null,
    contentPipeline: pipeline.rows.map((item) => ({ title: item.title || "Untitled post", status: item.status === "scheduled" ? "Scheduled" : "Drafting" })),
  };
}
