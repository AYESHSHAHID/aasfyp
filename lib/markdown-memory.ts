export type MarkdownChunk = {
  headingPath: string;
  content: string;
  chunkIndex: number;
};

export type ParsedMarkdown = {
  vaultPath: string;
  title: string;
  frontmatter: Record<string, unknown>;
  tags: string[];
  wikiLinks: string[];
  body: string;
  chunks: MarkdownChunk[];
};

function scalar(value: string): unknown {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if ((trimmed.startsWith("[") && trimmed.endsWith("]")) || (trimmed.startsWith("{") && trimmed.endsWith("}"))) {
    try { return JSON.parse(trimmed.replace(/'/g, '"')); } catch { return trimmed; }
  }
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) return trimmed.slice(1, -1);
  if (trimmed === "true" || trimmed === "false") return trimmed === "true";
  if (trimmed === "null") return null;
  return /^-?\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : trimmed;
}

function parseFrontmatter(lines: string[]) {
  if (lines[0]?.trim() !== "---") return { frontmatter: {}, bodyStart: 0 };
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
  if (end < 0) return { frontmatter: {}, bodyStart: 0 };
  const frontmatter: Record<string, unknown> = {};
  let listKey: string | null = null;
  for (const line of lines.slice(1, end)) {
    const listItem = line.match(/^\s*-\s+(.+)$/);
    if (listItem && listKey) {
      const list = Array.isArray(frontmatter[listKey]) ? frontmatter[listKey] as unknown[] : [];
      list.push(scalar(listItem[1]));
      frontmatter[listKey] = list;
      continue;
    }
    const match = line.match(/^\s*([^:#][^:]*):\s*(.*)$/);
    if (!match) continue;
    listKey = match[1].trim();
    frontmatter[listKey] = match[2].trim() ? scalar(match[2]) : [];
  }
  return { frontmatter, bodyStart: end + 1 };
}

function normalizeTags(frontmatter: Record<string, unknown>, body: string) {
  const values = Array.isArray(frontmatter.tags) ? frontmatter.tags : typeof frontmatter.tags === "string" ? [frontmatter.tags] : [];
  const tags = new Set(values.map(String).map((tag) => tag.replace(/^#/, "").trim()).filter(Boolean));
  Array.from(body.matchAll(/(^|\s)#([\w/-]+)/gm)).forEach((match) => tags.add(match[2]));
  return Array.from(tags).sort();
}

function chunksFor(body: string): MarkdownChunk[] {
  const lines = body.split(/\r?\n/);
  const chunks: MarkdownChunk[] = [];
  const headings: string[] = [];
  let content: string[] = [];
  const flush = () => {
    const value = content.join("\n").trim();
    if (value) chunks.push({ headingPath: headings.join(" > "), content: value, chunkIndex: chunks.length });
    content = [];
  };
  for (const line of lines) {
    const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (heading) {
      flush();
      headings.length = Math.min(headings.length, heading[1].length - 1);
      headings.push(heading[2].trim());
    } else content.push(line);
  }
  flush();
  return chunks.length ? chunks : [{ headingPath: "", content: body.trim(), chunkIndex: 0 }].filter((chunk) => chunk.content);
}

export function normalizeVaultPath(value: string) {
  const path = value.replace(/\\/g, "/").replace(/^\.\//, "");
  if (!path || path.startsWith("/") || path.split("/").includes("..") || !path.toLowerCase().endsWith(".md")) throw new Error("Only safe relative .md vault paths are supported.");
  return path;
}

export function parseMarkdown(vaultPath: string, source: string): ParsedMarkdown {
  const normalizedPath = normalizeVaultPath(vaultPath);
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/);
  const { frontmatter, bodyStart } = parseFrontmatter(lines);
  const body = lines.slice(bodyStart).join("\n").trim();
  const firstHeading = body.match(/^#\s+(.+)$/m);
  const title = String(frontmatter.title ?? firstHeading?.[1]?.trim() ?? normalizedPath.split("/").pop()!.replace(/\.md$/i, ""));
  return {
    vaultPath: normalizedPath,
    title,
    frontmatter,
    tags: normalizeTags(frontmatter, body),
    wikiLinks: Array.from(body.matchAll(/\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g)).map((match) => match[1].trim()).filter(Boolean),
    body,
    chunks: chunksFor(body),
  };
}