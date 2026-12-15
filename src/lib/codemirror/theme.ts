import { EditorView } from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";

/** Editor chrome, driven by the app's CSS variables so it follows light and dark mode. */
export const editorTheme = EditorView.theme({
  "&": {
    height: "100%",
    fontSize: "calc(13px * var(--font-scale))",
    backgroundColor: "var(--bg)",
    color: "var(--fg)",
  },
  ".cm-scroller": {
    fontFamily: "var(--font-mono)",
    lineHeight: "1.65",
  },
  ".cm-content": { padding: "16px 0 40vh", caretColor: "var(--accent)" },
  ".cm-gutters": {
    backgroundColor: "var(--bg)",
    color: "var(--fg-faint)",
    border: "none",
    paddingLeft: "8px",
  },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--fg-muted)" },
  ".cm-activeLine": { backgroundColor: "var(--bg-hover)" },
  ".cm-cursor": { borderLeftColor: "var(--accent)", borderLeftWidth: "2px" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": {
    backgroundColor: "var(--selection) !important",
  },
  ".cm-matchingBracket": { backgroundColor: "var(--bg-active)", outline: "none" },
  ".cm-foldPlaceholder": { backgroundColor: "var(--bg-active)", border: "none", color: "var(--fg-muted)" },
  ".cm-find-match": { backgroundColor: "var(--highlight)", borderRadius: "2px" },
  ".cm-find-match-active": { backgroundColor: "var(--highlight-active)" },
  "&.cm-focused": { outline: "none" },
  ".cm-tooltip": {
    backgroundColor: "var(--bg-elevated)",
    border: "none",
    boxShadow: "var(--shadow)",
    borderRadius: "8px",
  },
});

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword], color: "#c2477f" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "#3a8a53" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "#b5651d" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "var(--fg-faint)", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "#3f6fd8" },
  { tag: [t.typeName, t.className, t.namespace], color: "#8a5cd1" },
  { tag: [t.propertyName, t.attributeName], color: "#2f86a8" },
  { tag: [t.tagName], color: "#c2477f" },
  { tag: t.heading, fontWeight: "700", color: "var(--fg)" },
  { tag: t.heading1, fontSize: "1.25em" },
  { tag: t.heading2, fontSize: "1.12em" },
  { tag: t.strong, fontWeight: "700" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "var(--accent)" },
  { tag: t.quote, color: "var(--fg-muted)", fontStyle: "italic" },
  { tag: t.monospace, color: "#c2477f" },
  { tag: [t.processingInstruction, t.meta], color: "var(--fg-faint)" },
  { tag: t.invalid, color: "var(--danger)" },
]);

export const editorHighlighting = syntaxHighlighting(highlight);
