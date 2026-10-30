import { query } from "@/lib/postgres";
import { parseMarkdown, type ParsedMarkdown } from "@/lib/markdown-memory";

export async function listMemory(organizationSlug: string, search?: string) {
  const result = await query(
    `select d.id, o.slug as "organizationId", d.vault_path as "vaultPath", d.title,
            d.frontmatter, d.tags, d.wiki_links as "wikiLinks", d.body,
            c.heading_path as heading, c.content as "matchedContent",
            d.created_at as "createdAt", d.updated_at as "updatedAt",
            ts_rank(c.search_vector || to_tsvector('english', d.title || ' ' || coalesce(d.tags::text, '')), websearch_to_tsquery('english', coalesce($2, ''))) as rank
     from vault_documents d
     join organizations o on o.id = d.organization_id
     left join vault_chunks c on c.document_id = d.id
     where o.slug = $1
        and ($2::text is null or $2 = '' or c.search_vector @@ websearch_to_tsquery('english', $2)
          or to_tsvector('english', d.title || ' ' || coalesce(d.tags::text, '')) @@ websearch_to_tsquery('english', $2))
     order by case when $2 is null or $2 = '' then 0 else rank end desc, d.updated_at desc, c.chunk_index`,
    [organizationSlug, search ?? null],
  );
  return result.rows.filter((row, index, rows) => index === rows.findIndex((candidate) => candidate.id === row.id));
}

export async function upsertMemory(organizationSlug: string, parsed: ParsedMarkdown) {
  const checksum = (await import("node:crypto")).createHash("sha256").update(parsed.body).digest("hex");
  const organization = await query<{ id: string }>("select id from organizations where slug = $1 and deleted_at is null", [organizationSlug]);
  if (!organization.rows[0]) return null;
  const unchanged = await query(
    `select id, vault_path as "vaultPath", title, frontmatter, tags, wiki_links as "wikiLinks", body,
            created_at as "createdAt", updated_at as "updatedAt", checksum
       from vault_documents where organization_id = $1 and vault_path = $2 and checksum = $3`,
    [organization.rows[0].id, parsed.vaultPath, checksum],
  );
  if (unchanged.rows[0]) return { ...unchanged.rows[0], skipped: true };
  const pool = await (await import("@/lib/postgres")).getPostgresPool();
  const connection = await pool.connect();
  try {
    await connection.query("begin");
    const document = await connection.query(
      `insert into vault_documents (organization_id, vault_path, title, body, frontmatter, tags, wiki_links, checksum, imported_at, updated_at)
       values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8, now(), now())
       on conflict (organization_id, vault_path) do update set title = excluded.title, body = excluded.body,
         frontmatter = excluded.frontmatter, tags = excluded.tags, wiki_links = excluded.wiki_links,
         checksum = excluded.checksum, imported_at = now(), updated_at = now()
       returning id, vault_path as "vaultPath", title, frontmatter, tags, wiki_links as "wikiLinks", body,
         created_at as "createdAt", updated_at as "updatedAt", checksum`,
      [organization.rows[0].id, parsed.vaultPath, parsed.title, parsed.body, JSON.stringify(parsed.frontmatter), JSON.stringify(parsed.tags), JSON.stringify(parsed.wikiLinks), checksum],
    );
    const documentId = document.rows[0].id;
    await connection.query("delete from vault_chunks where document_id = $1", [documentId]);
    for (const chunk of parsed.chunks) {
      await connection.query("insert into vault_chunks (document_id, heading_path, content, chunk_index) values ($1, $2, $3, $4)", [documentId, chunk.headingPath, chunk.content, chunk.chunkIndex]);
    }
    await connection.query("commit");
    return document.rows[0];
  } catch (error) {
    await connection.query("rollback");
    throw error;
  } finally {
    connection.release();
  }
}

export async function createMemory(organizationSlug: string, values: { vaultPath: string; title: string; body: string; frontmatter?: unknown }) {
  return upsertMemory(organizationSlug, parseMarkdown(values.vaultPath, `---\ntitle: ${values.title}\n---\n${values.body}`));
}
