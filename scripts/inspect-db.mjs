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

async function main() {
  try {
    const connInfo = await query("SELECT current_database() as db, current_user as usr, inet_server_addr() as addr, inet_server_port() as port, version()");
    console.log("Connection info:", connInfo.rows[0]);

    const tables = await query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name");
    console.log("Existing tables:", tables.rows.map(r => r.table_name));

    const roles = await query("SELECT rolname, rolsuper, rolinherit, rolcreaterole, rolcreatedb, rolcanlogin, rolbypassrls FROM pg_roles WHERE rolname IN ('postgres', 'aas_app_user')");
    console.log("Roles info:", roles.rows);
  } catch (err) {
    console.error("Error inspecting db:", err);
  } finally {
    process.exit(0);
  }
}

main();
