import { marked } from "marked";

/** Renders markdown to HTML for read-only previews (AI suggestions). */
export function renderMarkdown(markdown: string): string {
  return marked.parse(markdown, { async: false, gfm: true, breaks: false }) as string;
}

/** Removes a code fence the model may wrap its whole answer in. */
export function unwrapFence(text: string): string {
  const match = /^\s*```(?:markdown|md)?\s*\n([\s\S]*?)\n```\s*$/i.exec(text);
  return match ? match[1] : text;
}

/** Heuristic: does pasted plain text look like markdown worth parsing? */
export function looksLikeMarkdown(text: string): boolean {
  return /(^|\n)\s{0,3}(#{1,6}\s|[-*+]\s|\d+\.\s|>\s|```|\|.+\|)|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|!\[/.test(text);
}
