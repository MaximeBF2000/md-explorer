import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export const aiHighlightKey = new PluginKey<DecorationSet>("ai-highlight");

/**
 * Keeps the text the AI is working on visibly marked while focus is in the AI panel.
 * Set with `tr.setMeta(aiHighlightKey, { from, to })`, clear with `null`.
 */
export const AiHighlight = Extension.create({
  name: "aiHighlight",
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: aiHighlightKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, set) {
            const meta = tr.getMeta(aiHighlightKey) as { from: number; to: number } | null | undefined;
            if (meta === null) return DecorationSet.empty;
            if (meta) {
              return meta.from === meta.to
                ? DecorationSet.empty
                : DecorationSet.create(tr.doc, [Decoration.inline(meta.from, meta.to, { class: "ai-target" })]);
            }
            return set.map(tr.mapping, tr.doc);
          },
        },
        props: { decorations: (state) => aiHighlightKey.getState(state) },
      }),
    ];
  },
});
