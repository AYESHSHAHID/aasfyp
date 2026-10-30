/**
 * Calendar Sync Adapters
 * ──────────────────────
 * Syncs events from external calendar providers into the local calendar_events
 * table.  Supported providers:
 *   • google  – Google Calendar API v3 (OAuth 2.0)
 *   • outlook – Microsoft Graph API v1 (OAuth 2.0)
 *
 * Each adapter:
 *  1. Fetches events since the last sync cursor (stored in integration_accounts).
 *  2. Upserts them into calendar_events using external_id as the conflict key.
 *  3. Updates last_synced_at on the integration_account row.
 *
 * Environment variables:
 *   GOOGLE_CALENDAR_CLIENT_ID, GOOGLE_CALENDAR_CLIENT_SECRET,
 *   GOOGLE_CALENDAR_REDIRECT_URI
 *   MICROSOFT_GRAPH_CLIENT_ID, MICROSOFT_GRAPH_CLIENT_SECRET,
 *   MICROSOFT_GRAPH_TENANT_ID
 */

import { query } from "@/lib/postgres";

export type CalendarProvider = "google" | "outlook";

export type SyncResult = {
  provider: CalendarProvider;
  organizationId: string;
  synced: number;
  errors: string[];
  syncedAt: string;
};

type ExternalEvent = {
  externalId: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  location?: string | null;
  timezone?: string;
  attendees: { email: string; name?: string }[];
  calendarId?: string;
};

// ─── Google Calendar ──────────────────────────────────────────────────────────

async function refreshGoogleToken(refreshToken: string): Promise<string | null> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CALENDAR_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CALENDAR_CLIENT_SECRET ?? "",
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.access_token ?? null;
}

async function fetchGoogleEvents(accessToken: string, calendarId = "primary", syncToken?: string | null): Promise<{ events: ExternalEvent[]; nextSyncToken?: string }> {
  const params = new URLSearchParams({
    maxResults: "250",
    singleEvents: "true",
    orderBy: "startTime",
  });
  if (syncToken) {
    params.set("syncToken", syncToken);
  } else {
    // First sync: get events from the past 30 days onwards
    const since = new Date();
    since.setDate(since.getDate() - 30);
    params.set("timeMin", since.toISOString());
  }

  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Google Calendar API ${res.status}: ${text}`);
  }

  const json = await res.json();
  const events: ExternalEvent[] = (json.items ?? []).map((item: Record<string, unknown>) => {
    const start = item.start as Record<string, string> | undefined;
    const end = item.end as Record<string, string> | undefined;
    return {
      externalId: String(item.id),
      title: typeof item.summary === "string" ? item.summary : "Untitled",
      description: typeof item.description === "string" ? item.description : "",
      startsAt: start?.dateTime ?? start?.date ?? new Date().toISOString(),
      endsAt: end?.dateTime ?? end?.date ?? new Date().toISOString(),
      location: typeof item.location === "string" ? item.location : null,
      timezone: start?.timeZone ?? "UTC",
      attendees: Array.isArray(item.attendees)
        ? (item.attendees as Array<{ email?: string; displayName?: string }>).map((a) => ({ email: a.email ?? "", name: a.displayName }))
        : [],
    };
  });

  return { events, nextSyncToken: json.nextSyncToken };
}

// ─── Microsoft Graph (Outlook) ────────────────────────────────────────────────

async function refreshOutlookToken(refreshToken: string): Promise<string | null> {
  const tenantId = process.env.MICROSOFT_GRAPH_TENANT_ID ?? "common";
  const res = await fetch(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.MICROSOFT_GRAPH_CLIENT_ID ?? "",
      client_secret: process.env.MICROSOFT_GRAPH_CLIENT_SECRET ?? "",
      refresh_token: refreshToken,
      grant_type: "refresh_token",
      scope: "Calendars.Read offline_access",
    }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.access_token ?? null;
}

async function fetchOutlookEvents(accessToken: string, deltaLink?: string | null): Promise<{ events: ExternalEvent[]; nextDeltaLink?: string }> {
  const base = deltaLink ?? (() => {
    const since = new Date();
    since.setDate(since.getDate() - 30);
    return `https://graph.microsoft.com/v1.0/me/calendarView/delta?startDateTime=${since.toISOString()}&endDateTime=${new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString()}`;
  })();

  const res = await fetch(base, {
    headers: { Authorization: `Bearer ${accessToken}`, Prefer: `outlook.timezone="UTC"` },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Microsoft Graph API ${res.status}: ${text}`);
  }

  const json = await res.json();
  const events: ExternalEvent[] = (json.value ?? []).map((item: Record<string, unknown>) => {
    const start = item.start as Record<string, string> | undefined;
    const end = item.end as Record<string, string> | undefined;
    return {
      externalId: String(item.id),
      title: typeof item.subject === "string" ? item.subject : "Untitled",
      description: (item.bodyPreview as string) ?? "",
      startsAt: start?.dateTime ? `${start.dateTime}Z` : new Date().toISOString(),
      endsAt: end?.dateTime ? `${end.dateTime}Z` : new Date().toISOString(),
      location: typeof item.location === "object" && item.location !== null ? (item.location as { displayName?: string }).displayName ?? null : null,
      timezone: "UTC",
      attendees: Array.isArray(item.attendees)
        ? (item.attendees as Array<{ emailAddress?: { address?: string; name?: string } }>).map((a) => ({ email: a.emailAddress?.address ?? "", name: a.emailAddress?.name }))
        : [],
    };
  });

  return { events, nextDeltaLink: json["@odata.deltaLink"] };
}

// ─── Persist into local DB ────────────────────────────────────────────────────

async function upsertEvents(organizationId: string, createdBy: string, events: ExternalEvent[]): Promise<{ count: number; errors: string[] }> {
  let count = 0;
  const errors: string[] = [];

  for (const ev of events) {
    try {
      await query(
        `insert into calendar_events
           (organization_id, created_by, title, description, starts_at, ends_at, location, timezone, attendees, external_id, idempotency_key)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $10)
         on conflict (organization_id, idempotency_key)
         do update set
           title = excluded.title,
           description = excluded.description,
           starts_at = excluded.starts_at,
           ends_at = excluded.ends_at,
           location = excluded.location,
           timezone = excluded.timezone,
           attendees = excluded.attendees,
           updated_at = now()`,
        [
          organizationId,
          createdBy,
          ev.title,
          ev.description,
          ev.startsAt,
          ev.endsAt,
          ev.location ?? null,
          ev.timezone ?? "UTC",
          JSON.stringify(ev.attendees),
          ev.externalId,
        ],
      );
      count++;
    } catch (err) {
      errors.push(`Failed to upsert event ${ev.externalId}: ${String(err)}`);
    }
  }

  return { count, errors };
}

// ─── Public sync functions ────────────────────────────────────────────────────

export async function syncGoogleCalendar(
  organizationId: string,
  integrationAccountId: string,
  createdBy: string,
  credentials: { refreshToken: string; calendarId?: string; syncToken?: string | null },
): Promise<SyncResult> {
  const errors: string[] = [];

  const accessToken = await refreshGoogleToken(credentials.refreshToken);
  if (!accessToken) {
    return { provider: "google", organizationId, synced: 0, errors: ["Failed to refresh Google access token."], syncedAt: new Date().toISOString() };
  }

  let synced = 0;
  try {
    const { events, nextSyncToken } = await fetchGoogleEvents(accessToken, credentials.calendarId ?? "primary", credentials.syncToken);
    const result = await upsertEvents(organizationId, createdBy, events);
    synced = result.count;
    errors.push(...result.errors);

    // Persist new sync token and update last_synced_at
    await query(
      `update integration_accounts set
         credentials = credentials || $1::jsonb,
         last_synced_at = now(),
         updated_at = now()
       where id = $2`,
      [JSON.stringify({ syncToken: nextSyncToken ?? credentials.syncToken }), integrationAccountId],
    );
  } catch (err) {
    errors.push(String(err));
  }

  return { provider: "google", organizationId, synced, errors, syncedAt: new Date().toISOString() };
}

export async function syncOutlookCalendar(
  organizationId: string,
  integrationAccountId: string,
  createdBy: string,
  credentials: { refreshToken: string; deltaLink?: string | null },
): Promise<SyncResult> {
  const errors: string[] = [];

  const accessToken = await refreshOutlookToken(credentials.refreshToken);
  if (!accessToken) {
    return { provider: "outlook", organizationId, synced: 0, errors: ["Failed to refresh Outlook access token."], syncedAt: new Date().toISOString() };
  }

  let synced = 0;
  try {
    const { events, nextDeltaLink } = await fetchOutlookEvents(accessToken, credentials.deltaLink);
    const result = await upsertEvents(organizationId, createdBy, events);
    synced = result.count;
    errors.push(...result.errors);

    await query(
      `update integration_accounts set
         credentials = credentials || $1::jsonb,
         last_synced_at = now(),
         updated_at = now()
       where id = $2`,
      [JSON.stringify({ deltaLink: nextDeltaLink ?? credentials.deltaLink }), integrationAccountId],
    );
  } catch (err) {
    errors.push(String(err));
  }

  return { provider: "outlook", organizationId, synced, errors, syncedAt: new Date().toISOString() };
}

/** Load all active calendar integration accounts and run their sync */
export async function syncAllCalendars(organizationId: string, createdBy: string): Promise<SyncResult[]> {
  const accounts = await query<{ id: string; provider: string; credentials: Record<string, string> }>(
    `select id, provider, credentials from integration_accounts
     where organization_id = $1 and provider in ('google', 'outlook') and status = 'active' and deleted_at is null`,
    [organizationId],
  );

  return Promise.all(
    accounts.rows.map((acc) => {
      if (acc.provider === "google") {
        return syncGoogleCalendar(organizationId, acc.id, createdBy, {
          refreshToken: acc.credentials.refreshToken ?? acc.credentials.refresh_token,
          calendarId: acc.credentials.calendarId,
          syncToken: acc.credentials.syncToken ?? null,
        });
      }
      return syncOutlookCalendar(organizationId, acc.id, createdBy, {
        refreshToken: acc.credentials.refreshToken ?? acc.credentials.refresh_token,
        deltaLink: acc.credentials.deltaLink ?? null,
      });
    }),
  );
}
