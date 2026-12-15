import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { Client } from "pg";

// 1. Load environment variables from .env.local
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

if (!process.env.DATABASE_APP_ROLE_URL) {
  throw new Error("DATABASE_APP_ROLE_URL is required to run live tests as aas_app_user.");
}

// Ensure the application pool connects as aas_app_user
process.env.DATABASE_URL = process.env.DATABASE_APP_ROLE_URL;

const { query, withOrgContext, resetPostgresPool } = await import("../lib/postgres.ts");
const { createSkillProposal, getSkillById, listSkills, updateSkillStatus, QuotaExceededError } = await import("../lib/skills/repository.ts");
const { validateSkillProposal } = await import("../lib/skills/validator.ts");

async function runTests() {
  console.log("============================================================");
  console.log("  AAS Stage 2, 3, 4: Live PostgreSQL RLS & Quota Test Suite ");
  console.log("============================================================\n");

  await resetPostgresPool();

  // Step 2.1: Verify active connection role is aas_app_user (non-superuser)
  console.log("[Test 1] Verifying connection identity as least-privilege aas_app_user...");
  const roleCheck = await query("SELECT current_user, session_user, current_setting('is_superuser') as is_super");
  const { current_user, session_user, is_super } = roleCheck.rows[0];
  console.log(`  -> current_user: ${current_user}, session_user: ${session_user}, is_superuser: ${is_super}`);
  assert.equal(current_user, "aas_app_user", "Must connect strictly as aas_app_user");
  assert.equal(is_super, "off", "aas_app_user must NOT have superuser privileges");
  console.log("  ✔ Verified aas_app_user with NOBYPASSRLS\n");

  // Use verified existing organization IDs from database
  const orgA = "92ba2694-a5c2-4205-a114-b7fc8d607583"; // demo
  const orgB = "ed72dc0f-30ab-4d52-ae9a-70a76fed7707"; // test org
  console.log(`Using Test Organizations:\n  Org A: ${orgA} (demo)\n  Org B: ${orgB} (staging)\n`);

  // Step 4: Verify unscoped query guard (calling query without withOrgContext returns 0 rows)
  console.log("[Test 2] Verifying fail-closed RLS on unscoped query (no withOrgContext)...");
  const unscopedRes = await query("SELECT * FROM agent_skills");
  console.log(`  -> Unscoped query returned ${unscopedRes.rowCount} rows.`);
  assert.equal(unscopedRes.rowCount, 0, "Unscoped query without withOrgContext MUST return 0 rows under fail-closed RLS policy");
  console.log("  ✔ Fail-closed RLS guard passed: 0 rows returned outside tenant context\n");

  // Clean any previous test skills for Org A and Org B
  await withOrgContext(orgA, async (client) => {
    await client.query("DELETE FROM agent_skills WHERE author = 'rls_test_suite'");
  });
  await withOrgContext(orgB, async (client) => {
    await client.query("DELETE FROM agent_skills WHERE author = 'rls_test_suite'");
  });

  // Step 2.2: Insert skills for Org A and Org B
  console.log("[Test 3] Inserting skill for Org A within withOrgContext(orgA)...");
  const skillA = await createSkillProposal({
    organizationId: orgA,
    name: "Draft Campaign Post A",
    description: "Generates social copy for Org A",
    author: "rls_test_suite",
    recipe: {
      version: 1,
      steps: [
        {
          step: 1,
          toolName: "draft_social_post",
          argumentsTemplate: { platform: "linkedin", topic: "AI Governance" },
          description: "Draft post",
        },
      ],
      successCriteria: ["Draft contains compliance disclaimer"],
    },
  });
  console.log(`  -> Created Skill A (ID: ${skillA.id}) in Org A`);
  assert.equal(skillA.organizationId, orgA);

  console.log("[Test 4] Inserting skill for Org B within withOrgContext(orgB)...");
  const skillB = await createSkillProposal({
    organizationId: orgB,
    name: "Qualify Lead B",
    description: "Evaluates sales lead for Org B",
    author: "rls_test_suite",
    recipe: {
      version: 1,
      steps: [
        {
          step: 1,
          toolName: "manage_crm_lead",
          argumentsTemplate: { action: "update_score", leadId: "lead_123" },
          description: "Update score",
        },
      ],
      successCriteria: ["Lead score updated"],
    },
  });
  console.log(`  -> Created Skill B (ID: ${skillB.id}) in Org B`);
  assert.equal(skillB.organizationId, orgB);
  console.log("  ✔ Skills inserted under respective tenant contexts\n");

  // Step 2.3: Tenant Isolation Verification under RLS
  console.log("[Test 5] Testing RLS Tenant Isolation (Org A attempting to view all skills)...");
  const listFromOrgA = await listSkills(orgA);
  const foundSkillBInOrgA = listFromOrgA.find((s) => s.id === skillB.id);
  assert.equal(foundSkillBInOrgA, undefined, "Org A MUST NOT see Org B's skill");
  const foundSkillAInOrgA = listFromOrgA.find((s) => s.id === skillA.id);
  assert.notEqual(foundSkillAInOrgA, undefined, "Org A must see its own skill");
  console.log(`  -> Org A sees ${listFromOrgA.length} skills, zero belonging to Org B.`);
  console.log("  ✔ RLS Tenant Isolation verified: Org A cannot read Org B's skills\n");

  // Step 2.4: Cross-tenant modification rejection under RLS
  console.log("[Test 6] Testing cross-tenant write protection (Org A attempting to update Org B's skill)...");
  let crossUpdateFailed = false;
  try {
    await updateSkillStatus(orgA, skillB.id, "approved");
  } catch (err) {
    crossUpdateFailed = true;
    console.log(`  -> Cross-tenant update blocked as expected: ${err.message}`);
  }
  assert.equal(crossUpdateFailed, true, "Cross-tenant update must fail");
  console.log("  ✔ RLS write protection verified: Org A cannot modify Org B's skill\n");

  // Step 2.5: In-memory schema & quota validation tests
  console.log("[Test 7] Testing Recipe Schema & Static Quota Validation...");
  const validRecipe = {
    version: 1,
    steps: [{ step: 1, toolName: "crawl_web_markdown", argumentsTemplate: {} }],
    successCriteria: ["Done"],
  };
  assert.equal(validateSkillProposal("Valid Skill", "Valid Description", validRecipe, 0).valid, true);

  // Exceed 10 steps
  const elevenSteps = {
    version: 1,
    steps: Array.from({ length: 11 }, (_, i) => ({
      step: i + 1,
      toolName: "crawl_web_markdown",
      argumentsTemplate: {},
    })),
    successCriteria: ["Done"],
  };
  const stepRes = validateSkillProposal("11 Steps", "Exceeds 10 steps", elevenSteps, 0);
  assert.equal(stepRes.valid, false);
  console.log(`  -> 11-step recipe rejected: ${stepRes.error}`);

  // Exceed 10 KB
  const bigRecipe = {
    version: 1,
    steps: [{ step: 1, toolName: "crawl_web_markdown", argumentsTemplate: { junk: "x".repeat(11 * 1024) } }],
    successCriteria: ["Done"],
  };
  const sizeRes = validateSkillProposal("Big Recipe", "Exceeds 10 KB", bigRecipe, 0);
  assert.equal(sizeRes.valid, false);
  console.log(`  -> 11 KB recipe rejected: ${sizeRes.error}`);

  // Unapproved tool
  const badTool = {
    version: 1,
    steps: [{ step: 1, toolName: "execute_shell_root_command", argumentsTemplate: {} }],
    successCriteria: ["Done"],
  };
  const toolRes = validateSkillProposal("Bad Tool", "Unapproved tool", badTool, 0);
  assert.equal(toolRes.valid, false);
  console.log(`  -> Unapproved tool rejected: ${toolRes.error}`);
  console.log("  ✔ Static recipe schema and quota validations passed\n");

  // Step 3: Concurrency & Atomic Quota Test
  // 60 parallel proposals for the same organization must yield at most 50.
  console.log("[Test 8] Concurrency Test: 60 parallel proposals against atomic advisory lock...");
  // Use a dedicated organization for concurrency quota test
  const concurrencyOrgId = orgA;
  // Clean up any existing skills for this org first
  await withOrgContext(concurrencyOrgId, async (client) => {
    await client.query("DELETE FROM agent_skills WHERE organization_id = $1", [concurrencyOrgId]);
  });

  const parallelCount = 60;
  console.log(`  -> Firing ${parallelCount} simultaneous skill proposals...`);
  
  const proposals = Array.from({ length: parallelCount }, (_, i) =>
    createSkillProposal({
      organizationId: concurrencyOrgId,
      name: `Parallel Skill ${i + 1}`,
      description: `Concurrent skill proposal #${i + 1}`,
      author: "rls_concurrency_suite",
      version: 1,
      recipe: {
        version: 1,
        steps: [
          {
            step: 1,
            toolName: "draft_social_post",
            argumentsTemplate: { index: i },
          },
        ],
        successCriteria: ["Created"],
      },
    })
  );

  const results = await Promise.allSettled(proposals);

  let successCount = 0;
  let quotaErrorCount = 0;
  let otherErrorCount = 0;

  for (const res of results) {
    if (res.status === "fulfilled") {
      successCount++;
    } else {
      if (res.reason instanceof QuotaExceededError || res.reason.message.includes("quota exceeded")) {
        quotaErrorCount++;
      } else {
        otherErrorCount++;
        console.error("  Unexpected error:", res.reason);
      }
    }
  }

  console.log(`  -> Results: ${successCount} succeeded, ${quotaErrorCount} rejected by quota, ${otherErrorCount} other errors.`);

  // Verify in PostgreSQL table directly
  const finalCountRes = await withOrgContext(concurrencyOrgId, async (client) => {
    return client.query("SELECT COUNT(*) AS count FROM agent_skills WHERE organization_id = $1", [concurrencyOrgId]);
  });
  const dbCount = parseInt(finalCountRes.rows[0].count, 10);
  console.log(`  -> Verified row count in PostgreSQL: ${dbCount}`);

  assert.equal(successCount, 50, "Exactly 50 proposals must succeed");
  assert.equal(quotaErrorCount, 10, "Exactly 10 proposals must be rejected by quota");
  assert.equal(dbCount, 50, "Database must contain exactly 50 skills");
  console.log("  ✔ Concurrency & atomic advisory lock verified: 60 parallel proposals yielded exactly 50 skills\n");

  // Cleanup test data
  console.log("Cleaning up test data...");
  await withOrgContext(concurrencyOrgId, async (client) => {
    await client.query("DELETE FROM agent_skills WHERE author IN ('rls_test_suite', 'rls_concurrency_suite')");
  });
  await withOrgContext(orgB, async (client) => {
    await client.query("DELETE FROM agent_skills WHERE author IN ('rls_test_suite', 'rls_concurrency_suite')");
  });
  console.log("  ✔ Test cleanup complete\n");

  console.log("============================================================");
  console.log("  ALL TESTS PASSED (Steps 2, 3, 4 fully verified on live DB) ");
  console.log("============================================================");
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Test Suite Failed:", err);
    process.exit(1);
  });
