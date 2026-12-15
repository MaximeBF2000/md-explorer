/** Escapes a value for a double-quoted HTML attribute written into markdown. */
export function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/**
 * A `<video …></video>` written on one line is inline HTML to the markdown parser, which
 * would drop it. Splitting the closing tag onto its own line makes it an HTML block.
 */
export function prepareMarkdownForEditor(markdown: string): string {
  return markdown.replace(/^([ \t]*<video\b[^>\n]*>)[ \t]*(<\/video>)[ \t]*$/gim, "$1\n$2");
}
