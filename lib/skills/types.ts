// ============================================================
//  AAS Agent Skills — Types & Declarative Recipe Schema
// ============================================================

export type SkillStatus = "pending" | "approved" | "rejected" | "retired";

export interface SkillRecipeStep {
  step: number;
  toolName: string;
  argumentsTemplate: Record<string, unknown>;
  description?: string;
}

export interface SkillRecipe {
  version: number;
  steps: SkillRecipeStep[];
  successCriteria: string[];
}

export interface AgentSkillRecord {
  id: string;
  organizationId: string;
  name: string;
  description: string;
  recipe: SkillRecipe;
  version: number;
  status: SkillStatus;
  author: string;
  createdByRunId?: string;
  createdAt: string;
  updatedAt: string;
}
