import fs from "node:fs";
import path from "node:path";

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

const { query } = await import("../lib/postgres.ts");

async function check() {
  const res = await query("SELECT id, slug, name FROM organizations");
  console.log("Organizations count:", res.rowCount);
  console.log("Rows:", res.rows);
  const rlsCheck = await query("SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname IN ('organizations', 'agent_skills')");
  console.log("RLS status on tables:", rlsCheck.rows);
  process.exit(0);
}

check().catch(console.error);
