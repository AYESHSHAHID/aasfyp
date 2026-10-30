import assert from "node:assert/strict";
import { parseMarkdown, normalizeVaultPath } from "../lib/markdown-memory.ts";

const note = parseMarkdown("projects/launch.md", `---\ntitle: Launch Plan\ntags:\n  - roadmap\n  - #priority\nowner: Ayesha\n---\n# Launch Plan\n\nShip the first release. #release\n\n## Risks\n\nTrack [[Budget]] and [[Team#Owners|team owners]].`);

assert.equal(note.vaultPath, "projects/launch.md");
assert.equal(note.title, "Launch Plan");
assert.deepEqual(note.frontmatter.owner, "Ayesha");
assert.deepEqual(note.tags, ["priority", "release", "roadmap"]);
assert.deepEqual(note.wikiLinks, ["Budget", "Team"]);
assert.equal(note.chunks.length, 2);
assert.equal(note.chunks[1].headingPath, "Launch Plan > Risks");
assert.match(note.chunks[1].content, /Track/);
assert.throws(() => normalizeVaultPath("../private.md"));
assert.throws(() => normalizeVaultPath("assets/image.png"));

console.log("Markdown memory parser checks passed.");