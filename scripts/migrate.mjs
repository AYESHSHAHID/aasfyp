import { readdir, readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";

for (const fileName of [".env.local", ".env"]) {
  const filePath = path.join(process.cwd(), fileName);
  if (!existsSync(filePath)) continue;
  for (const line of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required to apply database migrations.");
}

const migrationsDirectory = path.join(process.cwd(), "db", "migrations");
const migrationFiles = (await readdir(migrationsDirectory))
  .filter((name) => /^\d+_.*\.sql$/.test(name))
  .sort();

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
});

await client.connect();
try {
  await client.query("select pg_advisory_lock($1)", [746173]);
  await client.query(`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `);

  for (const name of migrationFiles) {
    const alreadyApplied = await client.query("select 1 from schema_migrations where name = $1", [name]);
    if (alreadyApplied.rowCount) continue;

    await client.query("begin");
    try {
      await client.query(await readFile(path.join(migrationsDirectory, name), "utf8"));
      await client.query("insert into schema_migrations (name) values ($1)", [name]);
      await client.query("commit");
      console.log(`Applied ${name}`);
    } catch (error) {
      await client.query("rollback");
      throw new Error(`Failed to apply ${name}: ${error instanceof Error ? error.message : "unknown database error"}`);
    }
  }
} finally {
  await client.query("select pg_advisory_unlock($1)", [746173]);
  await client.end();
}