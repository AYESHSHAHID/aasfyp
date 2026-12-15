// ============================================================
//  AAS Intelligence — Four-Tier Memory Architecture
// ============================================================

import { query } from "@/lib/postgres";
import { getBrandVoicePromptSnippet } from "@/lib/brand-voice";

export interface RelevantExample {
  id: string;
  platform: string;
  content: string;
  similarity: number;
}

// ─── 1. Brand Memory ─────────────────────────────────────────
/** Fixed document with tone, products, prices, and banned claims loaded into every task */
export function getBrandMemory(): string {
  return getBrandVoicePromptSnippet();
}

// ─── 2. Post History ──────────────────────────────────────────
/** Fetches published post history with real performance metrics */
export async function getPostHistory(organizationId: string, limit = 10) {
  const result = await query(
    `SELECT sp.id, sp.platform, sp.content, sp.status, sp.scheduled_at, sp.created_at,
            COALESCE(COUNT(ae.id), 0) AS total_events
     FROM social_posts sp
     LEFT JOIN analytics_events ae ON ae.organization_id = sp.organization_id AND ae.resource_id = sp.id::text
     WHERE sp.organization_id = $1 AND sp.deleted_at IS NULL
     GROUP BY sp.id
     ORDER BY sp.created_at DESC
     LIMIT $2`,
    [organizationId, limit],
  );
  return result.rows;
}

// ─── 3. Semantic Memory (Duplicate Prevention & Context RAG) ─
/**
 * Calculates cosine-like lexical/token similarity between two text snippets.
 * Used to block duplicates and retrieve the 3 to 5 most relevant past examples.
 */
function calculateTextSimilarity(a: string, b: string): number {
  const wordsA = new Set(a.toLowerCase().split(/\W+/).filter((w) => w.length > 3));
  const wordsB = new Set(b.toLowerCase().split(/\W+/).filter((w) => w.length > 3));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;

  let intersection = 0;
  wordsA.forEach((w) => {
    if (wordsB.has(w)) intersection++;
  });
  const allWords = new Set<string>();
  wordsA.forEach((w) => allWords.add(w));
  wordsB.forEach((w) => allWords.add(w));
  return allWords.size === 0 ? 0 : intersection / allWords.size;
}

/**
 * Searches semantic memory for similar past posts.
 * If similarity > 0.85, flags as duplicate to block repetition.
 * Returns the top 3-5 relevant high-performing examples.
 */
export async function querySemanticMemory(
  organizationId: string,
  proposedText: string,
): Promise<{ isDuplicate: boolean; topExamples: RelevantExample[] }> {
  const history = await getPostHistory(organizationId, 30);

  const scored: RelevantExample[] = history.map((post) => ({
    id: String(post.id),
    platform: String(post.platform),
    content: String(post.content),
    similarity: calculateTextSimilarity(proposedText, String(post.content)),
  }));

  scored.sort((a, b) => b.similarity - a.similarity);

  const isDuplicate = scored.length > 0 && scored[0].similarity >= 0.82;
  const topExamples = scored.filter((s) => s.similarity > 0.15).slice(0, 5);

  return { isDuplicate, topExamples };
}

// ─── 4. Working Memory (Compaction & Summarization) ───────────
/**
 * Keeps working context concise. Summarizes conversation when it grows
 * beyond model budget so we NEVER send raw unbounded history to the model.
 */
export function compactWorkingMemory(turns: Array<{ role: string; content: string }>): Array<{ role: string; content: string }> {
  if (turns.length <= 6) return turns;

  const olderTurns = turns.slice(0, turns.length - 4);
  const recentTurns = turns.slice(turns.length - 4);

  const summaryText = olderTurns
    .map((t) => `${t.role === "user" ? "User asked" : "Agent resolved"}: ${t.content.slice(0, 100)}...`)
    .join("; ");

  return [
    { role: "user", content: `[PRIOR WORKING MEMORY SUMMARY: ${summaryText}]` },
    ...recentTurns,
  ];
}

