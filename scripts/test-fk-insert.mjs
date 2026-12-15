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

const { withOrgContext } = await import("../lib/postgres.ts");

const orgA = "92ba2694-a5c2-4205-a114-b7fc8d607583";

try {
  const res = await withOrgContext(orgA, async (client) => {
    const insertRes = await client.query(`
      INSERT INTO agent_skills (organization_id, name, description, recipe, version, status, author)
      VALUES ($1, 'Test FK Skill', 'Test FK', '{"version": 1, "steps": [], "successCriteria": []}', 1, 'pending', 'test')
      RETURNING *
    `, [orgA]);
    console.log("Insert succeeded:", insertRes.rows[0].id);

    const selectRes = await client.query("SELECT * FROM agent_skills WHERE id = $1", [insertRes.rows[0].id]);
    console.log("Select succeeded:", selectRes.rows[0].name);

    await client.query("DELETE FROM agent_skills WHERE id = $1", [insertRes.rows[0].id]);
    console.log("Delete succeeded");
    return true;
  });
  console.log("Result:", res);
} catch (err) {
  console.error("Test failed:", err);
} finally {
  process.exit(0);
}
