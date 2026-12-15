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

async function backup() {
  const backupDir = path.resolve(process.cwd(), "db", "backups");
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupFile = path.join(backupDir, `backup-${timestamp}.json`);

  console.log(`Starting backup to ${backupFile}...`);

  const tablesRes = await query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name");
  const tables = tablesRes.rows.map(r => r.table_name);

  const backupData = {
    timestamp: new Date().toISOString(),
    database: "postgres",
    tables: {}
  };

  for (const tbl of tables) {
    try {
      const rowsRes = await query(`SELECT * FROM "${tbl}"`);
      backupData.tables[tbl] = rowsRes.rows;
      console.log(`Backed up table ${tbl}: ${rowsRes.rows.length} rows`);
    } catch (err) {
      console.warn(`Could not backup table ${tbl}:`, err.message);
    }
  }

  fs.writeFileSync(backupFile, JSON.stringify(backupData, null, 2), "utf-8");
  console.log(`Backup completed successfully: ${backupFile}`);
  process.exit(0);
}

backup().catch(err => {
  console.error("Backup failed:", err);
  process.exit(1);
});
