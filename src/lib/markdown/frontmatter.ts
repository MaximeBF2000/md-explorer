/** YAML front matter ("---" block at the top) is kept aside so the rich editor never touches it. */

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

export interface SplitDocument {
  frontmatter: string | null;
  body: string;
}

export function splitFrontmatter(text: string): SplitDocument {
  const match = FRONTMATTER.exec(text);
  if (!match) return { frontmatter: null, body: text };
  return { frontmatter: match[1], body: text.slice(match[0].length).replace(/^\r?\n/, "") };
}

export function joinFrontmatter(frontmatter: string | null, body: string): string {
  if (frontmatter === null) return body;
  return `---\n${frontmatter}\n---\n\n${body}`;
}
