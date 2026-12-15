import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/core";
import { create } from "zustand";
import { computePosition, flip, offset, shift } from "@floating-ui/dom";
import { FolderOpen, Globe, Link2, FileText } from "lucide-react";
import { pickFile } from "@/lib/tauri/app";
import { guessLinkKind, linkFor } from "../editorLinks";

interface LinkPromptState {
  editor: Editor | null;
  baseDir: string;
  open: (editor: Editor, baseDir: string) => void;
  close: () => void;
}

export const useLinkPrompt = create<LinkPromptState>((set) => ({
  editor: null,
  baseDir: "/",
  open: (editor, baseDir) => set({ editor, baseDir }),
  close: () => set({ editor: null }),
}));

/** Inserts a link to a web page or a file: paste it, or pick a file in Finder. */
export function LinkPrompt() {
  const editor = useLinkPrompt((s) => s.editor);
  const baseDir = useLinkPrompt((s) => s.baseDir);
  const close = useLinkPrompt((s) => s.close);
  const [value, setValue] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editor) return;
    setValue("");
    // The editor re-focuses itself on the next frame after a slash command: focus after it.
    const timer = window.setTimeout(() => input.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [editor]);

  // Clicking anywhere else dismisses the prompt (the file dialog doesn't count: it's native).
  useEffect(() => {
    if (!editor) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) close();
    };
    window.addEventListener("mousedown", onDown, true);
    return () => window.removeEventListener("mousedown", onDown, true);
  }, [editor, close]);

  useLayoutEffect(() => {
    if (!editor || !box.current) return;
    const view = editor.view;
    const caret = view.coordsAtPos(view.state.selection.from);
    const reference = { getBoundingClientRect: () => new DOMRect(caret.left, caret.top, 1, caret.bottom - caret.top) };
    const element = box.current;
    void computePosition(reference, element, {
      placement: "bottom-start",
      strategy: "fixed",
      middleware: [offset(6), flip({ padding: 12 }), shift({ padding: 12 })],
    }).then(({ x, y }) => Object.assign(element.style, { left: `${x}px`, top: `${y}px` }));
  }, [editor]);

  if (!editor) return null;

  const dismiss = () => {
    close();
    editor.commands.focus();
  };

  const insert = async (raw: string) => {
    const link = await linkFor(raw, baseDir);
    if (!link) return;
    close();
    const { empty } = editor.state.selection;
    if (empty) {
      editor
        .chain()
        .focus()
        .insertContent([
          { type: "text", text: link.text, marks: [{ type: "link", attrs: { href: link.href } }] },
          { type: "text", text: " " },
        ])
        .run();
    } else {
      editor.chain().focus().setLink({ href: link.href }).run();
    }
  };

  const chooseFile = async () => {
    const file = await pickFile();
    if (file) await insert(file);
    else input.current?.focus();
  };

  const kind = value.trim() ? guessLinkKind(value) : null;

  return createPortal(
    <div ref={box} className="fixed z-40 w-[380px]" style={{ left: -9999, top: -9999 }}>
      <div className="animate-pop overflow-hidden rounded-xl bg-elevated shadow-pop">
        <div className="flex items-center gap-2 px-3 py-2">
          {kind === "web" ? (
            <Globe className="h-4 w-4 shrink-0 text-muted" />
          ) : kind === "file" ? (
            <FileText className="h-4 w-4 shrink-0 text-muted" />
          ) : (
            <Link2 className="h-4 w-4 shrink-0 text-muted" />
          )}
          <input
            ref={input}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                dismiss();
              } else if (e.key === "Enter") {
                e.preventDefault();
                void insert(value);
              }
            }}
            placeholder="Paste a link or a file path…"
            className="h-8 min-w-0 flex-1 bg-transparent text-[13.5px] text-fg outline-none placeholder:text-faint"
          />
        </div>
        <div className="flex items-center justify-between border-t border-line px-2 py-1.5">
          <button
            // Keep focus in the field: in WebKit a clicked button doesn't take focus.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => void chooseFile()}
            className="flex h-7 items-center gap-1.5 rounded-md px-2 text-[12.5px] text-muted hover:bg-hover hover:text-fg"
          >
            <FolderOpen className="h-3.5 w-3.5" /> Choose a file…
          </button>
          <span className="px-1 text-[10.5px] text-faint">↵ insert · Esc cancel</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
