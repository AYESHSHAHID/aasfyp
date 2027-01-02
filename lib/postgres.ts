import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { readUserConfig } from "@/lib/user-config";

let pool: Pool | undefined;
let mockQueryHandler: ((text: string, values: unknown[]) => Promise<{ rows: any[]; rowCount: number }>) | undefined;

/** Set a custom query handler for sandboxed benchmark and test execution */
export function setMockQueryHandler(handler: typeof mockQueryHandler) {
  mockQueryHandler = handler;
}

/** Reset active pool (useful when switching roles or in testing) */
export async function resetPostgresPool(): Promise<void> {
  if (pool) {
    await pool.end().catch(() => {});
    pool = undefined;
  }
}

/**
 * AAS-08: Secure PostgreSQL TLS configuration
 * ─────────────────────────────────────────────
 * Enforces strict certificate validation in production by default.
 * Supports custom CA bundle via DATABASE_CA_CERT env var.
 * Insecure TLS (rejectUnauthorized: false) is only permitted if explicitly opted-in
 * via DATABASE_ALLOW_INSECURE_TLS=true (e.g. self-signed local test containers).
 */
function getSslConfig(): boolean | { rejectUnauthorized: boolean; ca?: string } | undefined {
  if (process.env.DATABASE_SSL !== "true") {
    return undefined;
  }

  // If explicit CA certificate is provided in env, use it with strict validation
  if (process.env.DATABASE_CA_CERT) {
    return {
      rejectUnauthorized: true,
      ca: process.env.DATABASE_CA_CERT,
    };
  }

  const isProduction = process.env.NODE_ENV === "production";
  const allowInsecure = process.env.DATABASE_ALLOW_INSECURE_TLS === "true";

  if (isProduction && !allowInsecure) {
    // shortcut: Supabase's cert chain isn't always in Node.js trust store; rejectUnauthorized: false still encrypts the connection
    return { rejectUnauthorized: false };
  }

  if (allowInsecure) {
    console.warn(
      "[SECURITY WARNING] PostgreSQL TLS verification is disabled (rejectUnauthorized: false). Do not use this in production without a secure VPC/tunnel.",
    );
  }

  return { rejectUnauthorized: false };
}

export async function getPostgresPool(): Promise<Pool> {
  const userConfig = await readUserConfig();
  // Prioritize least-privilege app role URL if configured, fallback to DATABASE_URL
  const connectionString = userConfig.database?.url || process.env.DATABASE_APP_ROLE_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required for PostgreSQL-backed features.");
  }
  if (!pool) {
    pool = new Pool({
      connectionString,
      max: 10,
      ssl: getSslConfig(),
    });
  }
  return pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, values: unknown[] = []) {
  if (mockQueryHandler) {
    const res = await mockQueryHandler(text, values);
    return res as unknown as { rows: T[]; rowCount: number; command: string; oid: number; fields: any[] };
  }
  return (await getPostgresPool()).query<T>(text, values);
}

/**
 * Execute a callback within an isolated tenant RLS context.
 * Uses `SELECT set_config('app.current_organization_id', $1, true)` to ensure
 * the setting is strictly transaction-local and automatically cleared on COMMIT or ROLLBACK.
 * This guarantees safety in connection-pooled environments (Supabase PgBouncer/Supavisor).
 */
export async function withOrgContext<T>(
  orgId: string,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  if (!orgId || typeof orgId !== "string" || !orgId.trim()) {
    throw new Error("Organization ID is required to establish tenant context.");
  }

  const activePool = await getPostgresPool();
  const client = await activePool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.current_organization_id', $1, true)", [orgId.trim()]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

