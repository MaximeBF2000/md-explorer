import { useEffect, useMemo, useRef } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import { buildExtensions } from "./extensions";
import { handleClickBelowContent } from "./editorClicks";
import { prepareMarkdownForEditor } from "@/lib/markdown/html";
import { TableCellMenu } from "./menus/TableCellMenu";
import { findKey, textIndex, type PmRange } from "./extensions/findHighlight";
import { SelectionToolbar } from "./menus/SelectionToolbar";
import { followLink } from "./editorLinks";
import { insertImageFiles } from "./editorImages";
import { findInText } from "@/lib/textSearch";
import { findRegistry, step, type FindResult } from "@/store/find";
import { registerDictationTarget } from "@/components/dictation/dictationStore";
import { useSettings } from "@/store/settings";
import { dirname } from "@/lib/path";
import { editorRegistry } from "./editorRegistry";

interface RichEditorProps {
  path: string;
  markdown: string;
  version: number;
  active: boolean;
  onChange: (getMarkdown: () => string) => void;
  onEditor?: (editor: Editor | null) => void;
}

/** The Notion-like WYSIWYG markdown editor. */
export function RichEditor({ path, markdown, version, active, onChange, onEditor }: RichEditorProps) {
  const baseDir = dirname(path);
  const spellcheck = useSettings((s) => s.spellcheck);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const extensions = useMemo(() => buildExtensions({ path, baseDir }), [path, baseDir]);

  const editor = useEditor(
    {
      extensions,
      content: prepareMarkdownForEditor(markdown),
      contentType: "markdown",
      immediatelyRender: true,
      shouldRerenderOnTransaction: false,
      editorProps: {
        attributes: { class: "md-content", spellcheck: String(spellcheck) },
        handleDOMEvents: {
          mousedown: (view, event) => handleClickBelowContent(view, event),
        },
        handleClickOn: (_view, _pos, _node, _nodePos, event) => {
          const anchor = (event.target as HTMLElement).closest("a");
          const href = anchor?.getAttribute("href");
          // A plain click opens the link (Shift/Option-click places the caret to edit it).
          if (!href || event.shiftKey || event.altKey || !_view.state.selection.empty) return false;
          event.preventDefault();
          void followLink(href, baseDir);
          return true;
        },
        handlePaste: (_view, event) => {
          const files = [...(event.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
          if (files.length === 0 || !editorRef.current) return false;
          void insertImageFiles(editorRef.current, files, baseDir);
          return true;
        },
        handleDrop: (view, event) => {
          const files = [...(event.dataTransfer?.files ?? [])].filter((f) => f.type.startsWith("image/"));
          if (files.length === 0 || !editorRef.current) return false;
          const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
          void insertImageFiles(editorRef.current, files, baseDir, at);
          return true;
        },
      },
      onUpdate: ({ editor: e, transaction }) => {
        if (transaction.getMeta("external")) return;
        onChangeRef.current(() => e.getMarkdown());
      },
    },
    [extensions],
  );
  const editorRef = useRef<Editor | null>(editor);
  editorRef.current = editor;

  useEffect(() => {
    onEditor?.(editor);
    const unregister = editor ? editorRegistry.register(path, editor) : undefined;
    return () => {
      unregister?.();
      onEditor?.(null);
    };
  }, [editor, onEditor, path]);

  // Content replaced from disk (or after editing in raw mode).
  const loadedVersion = useRef(version);
  useEffect(() => {
    if (!editor || loadedVersion.current === version) return;
    loadedVersion.current = version;
    editor.commands.setContent(prepareMarkdownForEditor(markdown), { contentType: "markdown", emitUpdate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, version]);

  useEffect(() => {
    editor?.view.dom.setAttribute("spellcheck", String(spellcheck));
  }, [editor, spellcheck]);

  useEffect(() => {
    if (active && editor && !editor.isFocused) requestAnimationFrame(() => editor.commands.focus(undefined, { scrollIntoView: false }));
  }, [active, editor]);

  // Dictated text goes in at the cursor.
  useEffect(() => {
    if (!editor) return;
    return registerDictationTarget(path, (text) => {
      const { from } = editor.state.selection;
      const before = editor.state.doc.textBetween(Math.max(0, from - 1), from);
      const spacer = before && !/\s/.test(before) ? " " : "";
      editor.chain().focus().insertContent(spacer + text).run();
    });
  }, [editor, path]);

  // Find-in-file.
  useEffect(() => {
    if (!editor) return;
    let ranges: PmRange[] = [];
    let current = -1;
    let fuzzy = false;
    const show = (): FindResult => {
      const tr = editor.state.tr.setMeta(findKey, { ranges, current }).setMeta("addToHistory", false);
      editor.view.dispatch(tr);
      const target = ranges[current];
      if (target) {
        const dom = editor.view.domAtPos(target.from).node;
        const el = dom instanceof HTMLElement ? dom : dom.parentElement;
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      return { count: ranges.length, current, fuzzy };
    };
    return findRegistry.register(path, {
      search(query) {
        const index = textIndex(editor.state.doc);
        const found = findInText(index.text, query);
        fuzzy = found.fuzzy;
        ranges = found.ranges.map((r) => ({ from: index.toPos(r.from), to: index.toPos(r.to) }));
        const head = editor.state.selection.from;
        current = ranges.length ? Math.max(0, ranges.findIndex((r) => r.from >= head)) : -1;
        return show();
      },
      next: () => ((current = step(current, ranges.length, 1)), show()),
      previous: () => ((current = step(current, ranges.length, -1)), show()),
      clear() {
        ranges = [];
        current = -1;
        editor.view.dispatch(editor.state.tr.setMeta(findKey, { ranges: [], current: -1 }));
      },
    });
  }, [editor, path]);

  if (!editor) return null;
  return (
    <>
      <EditorContent editor={editor} />
      <SelectionToolbar editor={editor} baseDir={baseDir} />
      <TableCellMenu editor={editor} />
    </>
  );
}
