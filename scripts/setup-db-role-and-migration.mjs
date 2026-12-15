import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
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

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required.");
}

async function main() {
  console.log("Connecting with admin/postgres credentials to apply migration 010 and setup role...");
  const adminClient = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
  });

  await adminClient.connect();

  try {
    // 1. Run migration 010
    console.log("Applying 010_agent_skills.sql...");
    const migrationSql = fs.readFileSync(path.resolve(process.cwd(), "db/migrations/010_agent_skills.sql"), "utf-8");
    await adminClient.query("BEGIN");
    await adminClient.query(migrationSql);
    await adminClient.query(
      "INSERT INTO schema_migrations (name) VALUES ('010_agent_skills.sql') ON CONFLICT (name) DO NOTHING"
    );
    await adminClient.query("COMMIT");
    console.log("Migration 010_agent_skills.sql applied successfully.");

    // 2. Generate or retrieve password for aas_app_user
    let rolePassword = process.env.DATABASE_APP_ROLE_PASSWORD;
    if (!rolePassword) {
      rolePassword = crypto.randomBytes(24).toString("base64url");
    }

    // 3. Create or update aas_app_user with NOBYPASSRLS
    console.log("Configuring aas_app_user role with NOBYPASSRLS...");
    const roleExists = await adminClient.query("SELECT 1 FROM pg_roles WHERE rolname = 'aas_app_user'");
    if (roleExists.rowCount === 0) {
      await adminClient.query(`CREATE ROLE aas_app_user WITH LOGIN PASSWORD '${rolePassword}' NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE`);
      console.log("Created role aas_app_user with NOBYPASSRLS.");
    } else {
      await adminClient.query(`ALTER ROLE aas_app_user WITH LOGIN PASSWORD '${rolePassword}' NOBYPASSRLS`);
      console.log("Updated role aas_app_user password and NOBYPASSRLS.");
    }

    // 4. Grant least-privilege permissions
    console.log("Granting least-privilege permissions to aas_app_user...");
    await adminClient.query("GRANT USAGE ON SCHEMA public TO aas_app_user");
    await adminClient.query("GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO aas_app_user");
    await adminClient.query("GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO aas_app_user");
    await adminClient.query("ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO aas_app_user");
    await adminClient.query("ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO aas_app_user");

    // 5. Revoke dangerous permissions
    console.log("Revoking DDL and dangerous permissions from aas_app_user...");
    await adminClient.query("REVOKE CREATE ON SCHEMA public FROM aas_app_user");
    await adminClient.query("REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM aas_app_user");
    await adminClient.query("REVOKE UPDATE, DELETE ON audit_events FROM aas_app_user");
    console.log("REVOKE UPDATE, DELETE ON audit_events completed.");

    // 6. Formulate connection string for aas_app_user
    const adminUrl = new URL(process.env.DATABASE_URL);
    // In Supabase pooler, username format is user.project_ref
    let appUserFormatted = "aas_app_user";
    if (adminUrl.username.includes(".")) {
      const projectRef = adminUrl.username.split(".")[1];
      appUserFormatted = `aas_app_user.${projectRef}`;
    }

    const appRoleUrl = new URL(process.env.DATABASE_URL);
    appRoleUrl.username = appUserFormatted;
    appRoleUrl.password = rolePassword;

    console.log(`Testing connection as aas_app_user (${appUserFormatted})...`);
    
    // Test connecting as aas_app_user
    let testSuccess = false;
    let finalAppRoleUrl = appRoleUrl.toString();

    try {
      const testClient = new Client({
        connectionString: finalAppRoleUrl,
        ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
      });
      await testClient.connect();
      const testRes = await testClient.query("SELECT current_user, session_user, current_setting('is_superuser') as is_super");
      console.log("Connected as aas_app_user successfully:", testRes.rows[0]);
      await testClient.end();
      testSuccess = true;
    } catch (poolerErr) {
      console.warn("Connection via pooler format failed:", poolerErr.message);
      // Try direct connection if pooler rejected custom role
      if (adminUrl.port === "6543") {
        console.log("Attempting direct port 5432 connection for custom role...");
        const directUrl = new URL(process.env.DATABASE_URL);
        directUrl.port = "5432";
        directUrl.username = "aas_app_user";
        directUrl.password = rolePassword;
        const directClient = new Client({
          connectionString: directUrl.toString(),
          ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
        });
        await directClient.connect();
        const testRes = await directClient.query("SELECT current_user, session_user");
        console.log("Connected via port 5432 successfully:", testRes.rows[0]);
        await directClient.end();
        finalAppRoleUrl = directUrl.toString();
        testSuccess = true;
      }
    }

    if (!testSuccess) {
      throw new Error("Failed to verify connection as aas_app_user");
    }

    // 7. Update .env.local
    let envContent = fs.readFileSync(envPath, "utf-8");
    if (envContent.includes("DATABASE_APP_ROLE_URL=")) {
      envContent = envContent.replace(/DATABASE_APP_ROLE_URL=.*(\r?\n|$)/, `DATABASE_APP_ROLE_URL="${finalAppRoleUrl}"$1`);
    } else {
      envContent += `\nDATABASE_APP_ROLE_URL="${finalAppRoleUrl}"\n`;
    }
    fs.writeFileSync(envPath, envContent, "utf-8");
    console.log("DATABASE_APP_ROLE_URL successfully written to .env.local.");

  } finally {
    await adminClient.end();
  }
}

main().catch(err => {
  console.error("Migration/Setup Error:", err);
  process.exit(1);
});
