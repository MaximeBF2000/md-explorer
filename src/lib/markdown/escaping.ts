import { MarkdownManager } from "@tiptap/markdown";

/**
 * Tiptap's serializer escapes every `* _ [ ] ~ \` and backtick and HTML-encodes `& < >`,
 * so saving a note would turn "Q&A" into "Q&amp;A" and "a_b" into "a\_b". These rules
 * only escape what would really be misread as markdown, keeping files as the user wrote them.
 */
export function escapeMarkdownText(text: string): string {
  const isSpace = (c: string | undefined) => c === undefined || /\s/.test(c);
  const isWordChar = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}]/u.test(c);
  const backticks = (text.match(/`/g) ?? []).length;
  const tildes = (text.match(/~/g) ?? []).length;
  const hasLinkShape = /\[[^\]]*\]/.test(text);

  let out = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const prev = text[i - 1];
    const next = text[i + 1];
    switch (c) {
      case "\\":
        out += /[!-/:-@[-`{-~]/.test(next ?? "") ? "\\\\" : c;
        break;
      case "*":
        // A star with whitespace on both sides can never open or close emphasis.
        out += isSpace(prev) && isSpace(next) ? c : "\\*";
        break;
      case "_":
        // Intraword underscores (snake_case) are literal in GFM.
        out += (isWordChar(prev) && isWordChar(next)) || (isSpace(prev) && isSpace(next)) ? c : "\\_";
        break;
      case "`":
        out += backticks >= 2 ? "\\`" : c;
        break;
      case "~":
        out += tildes >= 2 ? "\\~" : c;
        break;
      case "[":
      case "]":
        out += hasLinkShape ? `\\${c}` : c;
        break;
      case "&":
        out += /^&(#\d+|#x[\da-f]+|[a-z][a-z\d]*);/i.test(text.slice(i)) ? "&amp;" : c;
        break;
      case "<":
        // Only what could start an HTML tag or autolink.
        out += /[a-z/!?]/i.test(next ?? "") ? "&lt;" : c;
        break;
      default:
        out += c;
    }
  }
  return escapeLineStart(out);
}

/** Text that starts like a block marker ("# ", "- ", "1. ", "> ") would turn into that block. */
function escapeLineStart(text: string): string {
  return text
    .replace(/^(#{1,6})(\s)/, "\\$1$2")
    .replace(/^([-+])(\s)/, "\\$1$2")
    .replace(/^(\d+)([.)])(\s)/, "$1\\$2$3")
    .replace(/^>/, "\\>");
}

type Encoder = (text: string, node: { marks?: unknown[] }, parent?: { type?: string }) => string;

let installed = false;

/** Swaps the serializer's escaping for `escapeMarkdownText`. Safe to call more than once. */
export function installSmartEscaping() {
  if (installed) return;
  installed = true;
  const proto = MarkdownManager.prototype as unknown as {
    encodeTextForMarkdown: Encoder;
    codeTypes?: Set<string>;
  };
  proto.encodeTextForMarkdown = function (this: { codeTypes: Set<string> }, text, node, parent) {
    const inCode =
      (parent?.type != null && this.codeTypes.has(parent.type)) ||
      (node.marks ?? []).some((m) => this.codeTypes.has(typeof m === "string" ? m : (m as { type: string }).type));
    return inCode ? text : escapeMarkdownText(text);
  };
}
