// ============================================================
//  AAS Agent Skills — Quota & Recipe Validator (Phase 4)
// ============================================================
import { findTool } from "../agents/tools";
import type { SkillRecipe } from "./types";

export const SKILL_QUOTAS = {
  MAX_SKILLS_PER_ORG: 50,
  MAX_RECIPE_BYTES: 10_240, // 10 KB
  MAX_STEPS_PER_RECIPE: 10,
  MAX_NAME_LENGTH: 64,
  MAX_DESCRIPTION_LENGTH: 300,
} as const;

export interface SkillValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates skill proposal against quotas and declarative execution constraints
 */
export function validateSkillProposal(
  name: string,
  description: string,
  recipe: unknown,
  currentOrgSkillCount: number,
): SkillValidationResult {
  // 1. Quota Check: Max 50 skills per organization
  if (currentOrgSkillCount >= SKILL_QUOTAS.MAX_SKILLS_PER_ORG) {
    return {
      valid: false,
      error: `Organization skill quota reached (${SKILL_QUOTAS.MAX_SKILLS_PER_ORG} skills max). Please retire or delete unused skills.`,
    };
  }

  // 2. Name validation
  if (!name || typeof name !== "string" || name.trim().length === 0) {
    return { valid: false, error: "Skill name is required." };
  }
  if (name.length > SKILL_QUOTAS.MAX_NAME_LENGTH) {
    return { valid: false, error: `Skill name too long (max ${SKILL_QUOTAS.MAX_NAME_LENGTH} characters).` };
  }
  if (!/^[a-zA-Z0-9_\-\s]+$/.test(name)) {
    return { valid: false, error: "Skill name can only contain alphanumeric characters, hyphens, and underscores." };
  }

  // 3. Description validation
  if (!description || typeof description !== "string") {
    return { valid: false, error: "Skill description is required." };
  }
  if (description.length > SKILL_QUOTAS.MAX_DESCRIPTION_LENGTH) {
    return { valid: false, error: `Skill description exceeds ${SKILL_QUOTAS.MAX_DESCRIPTION_LENGTH} characters.` };
  }

  // 4. Recipe Quota: Max 10 KB JSON payload
  if (!recipe || typeof recipe !== "object") {
    return { valid: false, error: "Skill recipe must be a valid JSON object." };
  }

  const recipeString = JSON.stringify(recipe);
  const recipeByteLength = Buffer.byteLength(recipeString, "utf8");
  if (recipeByteLength > SKILL_QUOTAS.MAX_RECIPE_BYTES) {
    return {
      valid: false,
      error: `Skill recipe exceeds maximum size limit of ${SKILL_QUOTAS.MAX_RECIPE_BYTES / 1024} KB (actual: ${(recipeByteLength / 1024).toFixed(1)} KB).`,
    };
  }

  // 5. Recipe Step Quota: Max 10 steps
  const typedRecipe = recipe as Partial<SkillRecipe>;
  if (!Array.isArray(typedRecipe.steps) || typedRecipe.steps.length === 0) {
    return { valid: false, error: "Skill recipe must contain at least 1 step." };
  }
  if (typedRecipe.steps.length > SKILL_QUOTAS.MAX_STEPS_PER_RECIPE) {
    return {
      valid: false,
      error: `Skill recipe exceeds maximum allowed steps (${SKILL_QUOTAS.MAX_STEPS_PER_RECIPE} max, found ${typedRecipe.steps.length}).`,
    };
  }

  // 6. Security constraint: Declarative recipes over EXISTING tools only
  for (const step of typedRecipe.steps) {
    if (!step.toolName || typeof step.toolName !== "string") {
      return { valid: false, error: "Each recipe step must specify a toolName." };
    }
    const registered = findTool(step.toolName);
    if (!registered) {
      return {
        valid: false,
        error: `Security violation: Recipe step references unapproved or non-existent tool '${step.toolName}'. Custom code execution is strictly prohibited.`,
      };
    }
  }

  return { valid: true };
}
