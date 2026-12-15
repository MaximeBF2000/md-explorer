import type { EditorView } from "@tiptap/pm/view";
import { TextSelection } from "@tiptap/pm/state";

/**
 * A click in the empty space below the last block puts the caret on a fresh line at the end,
 * like Notion: an empty paragraph is reused, otherwise one is added. Returns true when handled.
 */
export function handleClickBelowContent(view: EditorView, event: MouseEvent): boolean {
  if (event.button !== 0 || event.shiftKey || event.target !== view.dom) return false;
  const last = view.dom.lastElementChild;
  if (!last || event.clientY <= last.getBoundingClientRect().bottom) return false;

  event.preventDefault();
  const { state } = view;
  const lastNode = state.doc.lastChild;
  let tr = state.tr;
  const endsWithEmptyParagraph = lastNode?.type.name === "paragraph" && lastNode.content.size === 0;
  if (!endsWithEmptyParagraph) {
    tr = tr.insert(state.doc.content.size, state.schema.nodes.paragraph.create());
  }
  tr = tr.setSelection(TextSelection.create(tr.doc, tr.doc.content.size - 1)).scrollIntoView();
  view.dispatch(tr);
  view.focus();
  return true;
}
