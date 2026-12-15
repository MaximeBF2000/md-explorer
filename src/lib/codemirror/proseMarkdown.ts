import { RangeSetBuilder, type Extension } from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin, type DecorationSet, type ViewUpdate } from "@codemirror/view";
import { syntaxTree } from "@codemirror/language";

/**
 * Raw markdown that looks like the rich view: headings keep their size (line classes
 * `cm-h1`…`cm-h6`, styled in editor.css) and their `#` marks hang in the left margin, so
 * switching between Preview and Raw doesn't move the text.
 */
const headingLine = [1, 2, 3, 4, 5, 6].map((level) => Decoration.line({ class: `cm-h${level}` }));
const hangingMark = Decoration.mark({ class: "cm-hang" });

function decorate(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const tree = syntaxTree(view.state);
  for (const { from, to } of view.visibleRanges) {
    tree.iterate({
      from,
      to,
      enter(node) {
        const match = /^ATXHeading(\d)$/.exec(node.name);
        if (!match) return;
        const line = view.state.doc.lineAt(node.from);
        builder.add(line.from, line.from, headingLine[Number(match[1]) - 1]);
        // "## " (marks plus the following space) moves into the margin.
        const marks = /^#{1,6}[ \t]?/.exec(line.text);
        if (marks) builder.add(line.from, line.from + marks[0].length, hangingMark);
        return false;
      },
    });
  }
  return builder.finish();
}

const headings = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = decorate(view);
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged || syntaxTree(update.startState) !== syntaxTree(update.state)) {
        this.decorations = decorate(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

export function proseMarkdown(): Extension {
  return [headings];
}
