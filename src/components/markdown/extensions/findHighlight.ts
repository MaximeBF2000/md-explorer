import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";

export const findKey = new PluginKey<DecorationSet>("find-highlight");

export interface PmRange {
  from: number;
  to: number;
}

/** Highlights find-in-file matches. Set with `tr.setMeta(findKey, { ranges, current })`. */
export const FindHighlight = Extension.create({
  name: "findHighlight",
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: findKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, set) {
            const meta = tr.getMeta(findKey) as { ranges: PmRange[]; current: number } | undefined;
            if (meta) {
              return DecorationSet.create(
                tr.doc,
                meta.ranges.map((r, i) =>
                  Decoration.inline(r.from, r.to, { class: i === meta.current ? "find-match find-match-active" : "find-match" }),
                ),
              );
            }
            return set.map(tr.mapping, tr.doc);
          },
        },
        props: {
          decorations: (state) => findKey.getState(state),
        },
      }),
    ];
  },
});

/**
 * Flattens the document to plain text (blocks separated by newlines) and maps
 * text offsets back to document positions.
 */
export function textIndex(doc: PMNode) {
  const segments: { offset: number; pos: number; length: number }[] = [];
  let text = "";
  let first = true;
  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      if (!first) text += "\n";
      first = false;
    } else if (node.isText) {
      segments.push({ offset: text.length, pos, length: node.text!.length });
      text += node.text;
    }
    return true;
  });
  const toPos = (offset: number): number => {
    let lo = 0;
    let hi = segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (segments[mid].offset <= offset) lo = mid;
      else hi = mid - 1;
    }
    const segment = segments[lo];
    if (!segment) return 0;
    return segment.pos + Math.min(offset - segment.offset, segment.length);
  };
  return { text, toPos };
}
