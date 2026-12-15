import { StateEffect, StateField, type Extension } from "@codemirror/state";
import { Decoration, EditorView, type DecorationSet } from "@codemirror/view";
import type { TextRange } from "@/lib/textSearch";

/** Sets the find matches to highlight, and which one is current. */
export const setFindMatches = StateEffect.define<{ ranges: TextRange[]; current: number }>();

const match = Decoration.mark({ class: "cm-find-match" });
const activeMatch = Decoration.mark({ class: "cm-find-match cm-find-match-active" });

export const findHighlightField: Extension = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, tr) {
    decorations = decorations.map(tr.changes);
    for (const effect of tr.effects) {
      if (!effect.is(setFindMatches)) continue;
      const { ranges, current } = effect.value;
      const max = tr.state.doc.length;
      decorations = Decoration.set(
        ranges
          .filter((r) => r.to <= max && r.from < r.to)
          .map((r, i) => (i === current ? activeMatch : match).range(r.from, r.to)),
        true,
      );
    }
    return decorations;
  },
  provide: (field) => EditorView.decorations.from(field),
});
