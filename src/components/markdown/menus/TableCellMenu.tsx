import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/core";
import {
  ArrowDownToLine, ArrowLeftToLine, ArrowRightToLine, ArrowUpToLine, ChevronDown, Heading, Trash2,
} from "lucide-react";
import { showMenuAt, type MenuItem } from "@/components/ui/ContextMenu";

const CELL = ".md-content td, .md-content th";

/**
 * GitLab-style table controls: hovering a cell shows a small chevron in its corner, which
 * opens a menu to add or remove rows and columns around that cell.
 */
export function TableCellMenu({ editor }: { editor: Editor | null }) {
  const [cell, setCell] = useState<HTMLElement | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!editor) return;
    const root = editor.view.dom;
    const onMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-table-cell-button]")) return;
      const hovered = target?.closest<HTMLElement>(CELL) ?? null;
      setCell(hovered && root.contains(hovered) ? hovered : null);
    };
    // Scrolling or editing moves cells around: hide until the mouse moves again.
    const hide = () => setCell(null);
    document.addEventListener("mousemove", onMove);
    document.addEventListener("scroll", hide, true);
    editor.on("update", hide);
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("scroll", hide, true);
      editor.off("update", hide);
    };
  }, [editor]);

  useEffect(() => setRect(cell ? cell.getBoundingClientRect() : null), [cell]);

  if (!editor || !cell || !rect || !editor.isEditable) return null;

  const open = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Put the caret in the hovered cell so the table commands act on it.
    const pos = editor.view.posAtDOM(cell, 0);
    editor.chain().focus().setTextSelection(pos).run();
    const run = (command: (chain: ReturnType<Editor["chain"]>) => ReturnType<Editor["chain"]>) => () =>
      command(editor.chain().focus()).run();
    const items: MenuItem[] = [
      { label: "Insert row above", icon: <ArrowUpToLine />, onSelect: run((c) => c.addRowBefore()) },
      { label: "Insert row below", icon: <ArrowDownToLine />, onSelect: run((c) => c.addRowAfter()) },
      { label: "Insert column left", icon: <ArrowLeftToLine />, onSelect: run((c) => c.addColumnBefore()) },
      { label: "Insert column right", icon: <ArrowRightToLine />, onSelect: run((c) => c.addColumnAfter()) },
      { type: "separator" },
      { label: "Delete row", icon: <Trash2 />, danger: true, onSelect: run((c) => c.deleteRow()) },
      { label: "Delete column", icon: <Trash2 />, danger: true, onSelect: run((c) => c.deleteColumn()) },
      { type: "separator" },
      { label: "Toggle header row", icon: <Heading />, onSelect: run((c) => c.toggleHeaderRow()) },
      { label: "Delete table", icon: <Trash2 />, danger: true, onSelect: run((c) => c.deleteTable()) },
    ];
    const button = (e.currentTarget as HTMLElement).getBoundingClientRect();
    showMenuAt(button.left, button.bottom + 4, items);
  };

  return createPortal(
    <button
      data-table-cell-button
      onMouseDown={open}
      className="fixed z-30 flex h-5 w-5 items-center justify-center rounded-md border border-line-strong bg-elevated text-muted shadow-sm hover:text-fg"
      style={{ left: rect.right - 26, top: rect.top + 6 }}
      title="Table options"
    >
      <ChevronDown className="h-3.5 w-3.5" />
    </button>,
    document.body,
  );
}
