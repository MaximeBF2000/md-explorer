import { useState } from "react";
import clsx from "clsx";
import type { Editor } from "@tiptap/core";
import { BubbleMenu } from "@tiptap/react/menus";
import { useEditorState } from "@tiptap/react";
import {
  Bold, Italic, Strikethrough, Code, Highlighter, Link2, Sparkles, Heading1, Heading2, Heading3, Quote, ListTodo,
} from "lucide-react";
import { openAiPanel, useAi } from "../ai/aiStore";
import { hrefFor } from "../editorLinks";

/** Formatting and "Ask AI" toolbar shown above a text selection. */
export function SelectionToolbar({ editor, baseDir }: { editor: Editor; baseDir: string }) {
  const [linking, setLinking] = useState(false);
  const aiOpen = useAi((s) => s.editor === editor);
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      highlight: e.isActive("highlight"),
      link: e.isActive("link"),
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      quote: e.isActive("blockquote"),
      task: e.isActive("taskList"),
      href: (e.getAttributes("link").href as string | undefined) ?? "",
    }),
  });

  if (aiOpen) return null;
  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: "top", offset: 8, flip: true }}
      shouldShow={({ editor: e, state: s }) => {
        if (aiOpen || s.selection.empty || !e.isEditable) return false;
        if (s.selection.$from.parent.type.spec.code) return false;
        return s.doc.textBetween(s.selection.from, s.selection.to).trim().length > 0 || linking;
      }}
    >
      <div className="animate-pop flex items-center gap-0.5 rounded-lg bg-elevated p-1 shadow-pop" onMouseDown={(e) => e.preventDefault()}>
        {linking ? (
          <LinkInput
            initial={state.href}
            onDone={(raw) => {
              setLinking(false);
              if (raw === state.href) return void editor.commands.focus();
              // "google.com" becomes https://google.com; file paths become absolute.
              void hrefFor(raw, baseDir).then((href) => {
                const chain = editor.chain().focus().extendMarkRange("link");
                if (href) chain.setLink({ href }).run();
                else chain.unsetLink().run();
              });
            }}
          />
        ) : (
          <>
            <button
              onClick={() => openAiPanel(editor, "edit")}
              className="flex h-7 items-center gap-1.5 rounded-md px-2 text-[12.5px] font-medium text-violet-600 hover:bg-violet-500/10 dark:text-violet-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ask AI
            </button>
            <Divider />
            <ToolButton active={state.bold} onClick={() => editor.chain().focus().toggleBold().run()} title="Bold ⌘B"><Bold /></ToolButton>
            <ToolButton active={state.italic} onClick={() => editor.chain().focus().toggleItalic().run()} title="Italic ⌘I"><Italic /></ToolButton>
            <ToolButton active={state.strike} onClick={() => editor.chain().focus().toggleStrike().run()} title="Strikethrough ⌘⇧S"><Strikethrough /></ToolButton>
            <ToolButton active={state.code} onClick={() => editor.chain().focus().toggleCode().run()} title="Inline code ⌘E"><Code /></ToolButton>
            <ToolButton active={state.highlight} onClick={() => editor.chain().focus().toggleHighlight().run()} title="Highlight ⌘⇧H"><Highlighter /></ToolButton>
            <ToolButton active={state.link} onClick={() => setLinking(true)} title="Link"><Link2 /></ToolButton>
            <Divider />
            <ToolButton active={state.h1} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} title="Heading 1"><Heading1 /></ToolButton>
            <ToolButton active={state.h2} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} title="Heading 2"><Heading2 /></ToolButton>
            <ToolButton active={state.h3} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} title="Heading 3"><Heading3 /></ToolButton>
            <ToolButton active={state.quote} onClick={() => editor.chain().focus().toggleBlockquote().run()} title="Quote"><Quote /></ToolButton>
            <ToolButton active={state.task} onClick={() => editor.chain().focus().toggleTaskList().run()} title="To-do"><ListTodo /></ToolButton>
          </>
        )}
      </div>
    </BubbleMenu>
  );
}

function ToolButton({ active, children, onClick, title }: { active: boolean; children: React.ReactNode; onClick: () => void; title: string }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={clsx(
        "flex h-7 w-7 items-center justify-center rounded-md [&>svg]:h-[15px] [&>svg]:w-[15px]",
        active ? "bg-accent-soft text-accent" : "text-muted hover:bg-hover hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}

const Divider = () => <div className="mx-0.5 h-4 w-px bg-line" />;

function LinkInput({ initial, onDone }: { initial: string; onDone: (href: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <input
      autoFocus
      value={value}
      placeholder="Paste a link or a file path…"
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onDone(value.trim())}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onDone(value.trim());
        }
        if (e.key === "Escape") onDone(initial);
      }}
      className="h-7 w-[280px] bg-transparent px-2 text-[12.5px] text-fg outline-none placeholder:text-faint"
    />
  );
}
