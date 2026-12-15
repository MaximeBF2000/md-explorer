import { useEffect, useRef } from "react";
import { EditorState, Compartment } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { baseExtensions, languageFor, lineNumberGutter } from "@/lib/codemirror/setup";
import { proseMarkdown } from "@/lib/codemirror/proseMarkdown";
import { setFindMatches } from "@/lib/codemirror/findHighlight";
import { findInText, type TextRange } from "@/lib/textSearch";
import { findRegistry, step, type FindResult } from "@/store/find";

interface CodeEditorProps {
  path: string;
  /** Text to show; replacing `version` resets the editor to it. */
  text: string;
  version: number;
  onChange: (getText: () => string) => void;
  /** Language override (raw markdown uses the markdown language whatever the extension). */
  languagePath?: string;
  lineNumbers?: boolean;
  wrap?: boolean;
  /** Centered, padded column (for raw markdown). */
  prose?: boolean;
  active: boolean;
}

export function CodeEditor({ path, text, version, onChange, languagePath, lineNumbers = true, wrap = false, prose = false, active }: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const language = useRef(new Compartment());
  const gutter = useRef(new Compartment());
  const applyingExternal = useRef(false);
  onChangeRef.current = onChange;

  // Create the editor once.
  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: text,
        extensions: [
          baseExtensions({ wrap }),
          gutter.current.of(lineNumbers ? lineNumberGutter() : []),
          language.current.of([]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !applyingExternal.current) {
              onChangeRef.current(() => update.view.state.doc.toString());
            }
          }),
          prose ? [EditorView.contentAttributes.of({ class: "cm-prose" }), proseMarkdown()] : [],
        ],
      }),
    });
    view.current = editor;
    void languageFor(languagePath ?? path).then((ext) => {
      if (ext && view.current === editor) editor.dispatch({ effects: language.current.reconfigure(ext) });
    });
    return () => {
      editor.destroy();
      view.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    view.current?.dispatch({ effects: gutter.current.reconfigure(lineNumbers ? lineNumberGutter() : []) });
  }, [lineNumbers]);

  // Text replaced from disk.
  useEffect(() => {
    const editor = view.current;
    if (!editor || editor.state.doc.toString() === text) return;
    applyingExternal.current = true;
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: text } });
    applyingExternal.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  useEffect(() => {
    if (active) requestAnimationFrame(() => view.current?.focus());
  }, [active]);

  // Find-in-file support.
  useEffect(() => {
    let ranges: TextRange[] = [];
    let current = -1;
    let fuzzy = false;
    const show = (): FindResult => {
      const editor = view.current;
      if (editor) {
        const target = ranges[current];
        editor.dispatch({
          effects: [
            setFindMatches.of({ ranges, current }),
            ...(target ? [EditorView.scrollIntoView(target.from, { y: "center" })] : []),
          ],
          selection: target ? { anchor: target.from, head: target.to } : undefined,
        });
      }
      return { count: ranges.length, current, fuzzy };
    };
    return findRegistry.register(path, {
      search(query) {
        const doc = view.current?.state.doc.toString() ?? "";
        ({ ranges, fuzzy } = findInText(doc, query));
        const head = view.current?.state.selection.main.from ?? 0;
        current = ranges.length ? Math.max(0, ranges.findIndex((r) => r.from >= head)) : -1;
        return show();
      },
      next: () => ((current = step(current, ranges.length, 1)), show()),
      previous: () => ((current = step(current, ranges.length, -1)), show()),
      clear() {
        ranges = [];
        current = -1;
        view.current?.dispatch({ effects: setFindMatches.of({ ranges: [], current: -1 }) });
      },
    });
  }, [path]);

  return <div ref={host} className={prose ? "raw-markdown h-full" : "h-full"} />;
}
