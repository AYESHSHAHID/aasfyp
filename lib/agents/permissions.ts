/**
 * Central Tool Permission Policy (RBAC)
 * ──────────────────────────────────────
 * Single source of truth for agent tool execution permissions.
 * Enforces role-based access control (RBAC) across all 24 tools.
 *
 * Policy:
 *   - Any tool NOT explicitly mapped in TOOL_MINIMUM_ROLES is DENIED by default.
 *   - "viewer"   -> Read-only inspection tools
 *   - "operator" -> Drafting and standard database mutation tools
 *   - "admin"    -> Workflow automation (n8n), MCP execution, and integrations
 *   - "owner"    -> Inherits all permissions
 */

export type Role = "viewer" | "operator" | "admin" | "owner";

export const ROLE_RANK: Record<Role, number> = {
  viewer: 1,
  operator: 2,
  admin: 3,
  owner: 4,
};

/**
 * Explicit minimum role required to execute each tool.
 * Default for any tool NOT listed here is strict DENY.
 */
export const TOOL_MINIMUM_ROLES: Record<string, Role> = {
  // ── Read-only tools (viewer + above) ──
  list_tasks: "viewer",
  search_memory: "viewer",
  get_dashboard_summary: "viewer",
  get_analytics: "viewer",
  postiz_list_channels: "viewer",
  openshorts_get_clip_status: "viewer",
  search_web_trends: "viewer",
  chatwoot_get_conversations: "viewer",
  crawl_web_markdown: "viewer",
  analyze_post_performance: "viewer",
  mcp_discover_tools: "viewer",

  // ── Mutating & Drafting tools (operator + above) ──
  create_task: "operator",
  draft_social_post: "operator",
  create_calendar_event: "operator",
  draft_communication: "operator",
  generate_ai_content: "operator",
  postiz_schedule_post: "operator",
  openshorts_create_clip: "operator",
  sync_calendar_external: "operator",
  chatwoot_reply_message: "operator",
  manage_crm_lead: "operator",
  qualify_lead: "operator",

  // ── High-privilege / Integration execution tools (admin + above) ──
  trigger_n8n_workflow: "admin",
  mcp_call_tool: "admin",
};

export interface PermissionCheckResult {
  allowed: boolean;
  requiredRole?: Role;
  actualRole: Role;
  reason?: string;
}

/**
 * Checks whether a given role has permission to execute a tool.
 * Default is DENY for any unmapped tool.
 */
export function checkToolPermission(toolName: string, userRole: Role): PermissionCheckResult {
  const minimumRole = TOOL_MINIMUM_ROLES[toolName];

  if (!minimumRole) {
    return {
      allowed: false,
      actualRole: userRole,
      reason: `Tool '${toolName}' is not recognized or not authorized in the security policy (default DENY).`,
    };
  }

  const userRank = ROLE_RANK[userRole] ?? 0;
  const requiredRank = ROLE_RANK[minimumRole];

  if (userRank < requiredRank) {
    return {
      allowed: false,
      requiredRole: minimumRole,
      actualRole: userRole,
      reason: `Permission denied: Tool '${toolName}' requires minimum role '${minimumRole}', but current user has role '${userRole}'.`,
    };
  }

  return {
    allowed: true,
    requiredRole: minimumRole,
    actualRole: userRole,
  };
}

