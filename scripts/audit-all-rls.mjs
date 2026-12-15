import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, "utf-8");
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  }
}

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
});

await client.connect();

const tablesRes = await client.query(`
  SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity,
         count(p.policyname) as policy_count
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  LEFT JOIN pg_policies p ON p.schemaname = n.nspname AND p.tablename = c.relname
  WHERE n.nspname = 'public' AND c.relkind = 'r'
  GROUP BY c.relname, c.relrowsecurity, c.relforcerowsecurity
  ORDER BY c.relname
`);

console.log("=== Tables RLS Audit in public schema ===");
for (const row of tablesRes.rows) {
  console.log(`${row.relname.padEnd(30)} RLS: ${row.relrowsecurity ? 'ENABLED' : 'DISABLED'} | Policies: ${row.policy_count}`);
}

await client.end();
