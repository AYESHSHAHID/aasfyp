import { Pool, type QueryResultRow } from "pg";
import { readUserConfig } from "@/lib/user-config";

let pool: Pool | undefined;

export async function getPostgresPool(): Promise<Pool> {
  const userConfig = await readUserConfig();
  const connectionString = userConfig.database?.url || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required for PostgreSQL-backed features.");
  }
  if (!pool) {
    pool = new Pool({ connectionString, max: 10, ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined });
  }
  return pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, values: unknown[] = []) {
  return (await getPostgresPool()).query<T>(text, values);
}
