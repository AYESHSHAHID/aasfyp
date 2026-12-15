// ============================================================
//  AAS Agent Skills — Database Repository with RLS & Atomic Quota
// ============================================================

import { withOrgContext, type getPostgresPool } from "@/lib/postgres";
import { validateSkillProposal } from "./validator";
import type { AgentSkillRecord, SkillRecipe, SkillStatus } from "./types";
import type { PoolClient } from "pg";

export class QuotaExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QuotaExceededError";
  }
}

export interface CreateSkillProposalParams {
  organizationId: string;
  name: string;
  description: string;
  recipe: SkillRecipe;
  author: string;
  createdByRunId?: string;
  version?: number;
}

/**
 * Persists a new skill proposal with strict validation and atomic quota enforcement.
 * Employs PostgreSQL transaction-level advisory locks (`pg_advisory_xact_lock`)
 * to guarantee that concurrent creation requests for the same organization
 * cannot exceed the maximum 50 active skills quota.
 */
export async function createSkillProposal(params: CreateSkillProposalParams): Promise<AgentSkillRecord> {
  const { organizationId, name, description, recipe, author, createdByRunId, version = 1 } = params;

  // 1. In-memory schema & recipe validation (step limits, payload size, approved tools)
  const validation = validateSkillProposal(name, description, recipe, 0);
  if (!validation.valid) {
    throw new Error(`Invalid skill proposal: ${validation.error}`);
  }

  // 2. Execute within transaction-scoped RLS and advisory lock
  return withOrgContext(organizationId, async (client: PoolClient) => {
    // Acquire transaction-scoped advisory lock for this organization's quota
    // hashtext returns 32-bit int, cast to bigint. Lock automatically released at transaction end.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('skills_quota:' || $1)::bigint)", [organizationId]);

    // Check current active count
    const countRes = await client.query<{ count: string }>(
      "SELECT COUNT(*) AS count FROM agent_skills WHERE organization_id = $1 AND status != 'retired'",
      [organizationId]
    );
    const activeCount = parseInt(countRes.rows[0]?.count || "0", 10);
    const quotaValidation = validateSkillProposal(name, description, recipe, activeCount);
    if (!quotaValidation.valid) {
      throw new QuotaExceededError(quotaValidation.error || "Organization skill quota exceeded.");
    }

    // Insert skill proposal
    const insertRes = await client.query<any>(
      `INSERT INTO agent_skills (
        organization_id, name, description, recipe, version, status, author, created_by_run_id
      ) VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7)
      RETURNING *`,
      [
        organizationId,
        name.trim(),
        description.trim(),
        JSON.stringify(recipe),
        version,
        author.trim(),
        createdByRunId || null,
      ]
    );

    const row = insertRes.rows[0];
    return {
      id: row.id,
      organizationId: row.organization_id,
      name: row.name,
      description: row.description,
      recipe: typeof row.recipe === "string" ? JSON.parse(row.recipe) : row.recipe,
      version: row.version,
      status: row.status as SkillStatus,
      author: row.author,
      createdByRunId: row.created_by_run_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

/**
 * Retrieves an active or pending skill by ID within the caller's organization context.
 */
export async function getSkillById(organizationId: string, skillId: string): Promise<AgentSkillRecord | null> {
  return withOrgContext(organizationId, async (client: PoolClient) => {
    const res = await client.query<any>(
      "SELECT * FROM agent_skills WHERE id = $1 AND organization_id = $2",
      [skillId, organizationId]
    );
    if (res.rowCount === 0) return null;
    const row = res.rows[0];
    return {
      id: row.id,
      organizationId: row.organization_id,
      name: row.name,
      description: row.description,
      recipe: typeof row.recipe === "string" ? JSON.parse(row.recipe) : row.recipe,
      version: row.version,
      status: row.status as SkillStatus,
      author: row.author,
      createdByRunId: row.created_by_run_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

/**
 * Lists all skills visible to the organization.
 */
export async function listSkills(organizationId: string, statusFilter?: SkillStatus): Promise<AgentSkillRecord[]> {
  return withOrgContext(organizationId, async (client: PoolClient) => {
    let sql = "SELECT * FROM agent_skills WHERE organization_id = $1";
    const values: unknown[] = [organizationId];
    if (statusFilter) {
      sql += " AND status = $2";
      values.push(statusFilter);
    }
    sql += " ORDER BY created_at DESC";

    const res = await client.query<any>(sql, values);
    return res.rows.map((row) => ({
      id: row.id,
      organizationId: row.organization_id,
      name: row.name,
      description: row.description,
      recipe: typeof row.recipe === "string" ? JSON.parse(row.recipe) : row.recipe,
      version: row.version,
      status: row.status as SkillStatus,
      author: row.author,
      createdByRunId: row.created_by_run_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  });
}

/**
 * Updates a skill's status (e.g. approved, rejected, retired).
 */
export async function updateSkillStatus(
  organizationId: string,
  skillId: string,
  newStatus: SkillStatus
): Promise<AgentSkillRecord> {
  return withOrgContext(organizationId, async (client: PoolClient) => {
    const res = await client.query<any>(
      `UPDATE agent_skills
       SET status = $1, updated_at = NOW()
       WHERE id = $2 AND organization_id = $3
       RETURNING *`,
      [newStatus, skillId, organizationId]
    );
    if (res.rowCount === 0) {
      throw new Error(`Skill with ID ${skillId} not found in this organization.`);
    }
    const row = res.rows[0];
    return {
      id: row.id,
      organizationId: row.organization_id,
      name: row.name,
      description: row.description,
      recipe: typeof row.recipe === "string" ? JSON.parse(row.recipe) : row.recipe,
      version: row.version,
      status: row.status as SkillStatus,
      author: row.author,
      createdByRunId: row.created_by_run_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}
