import { useEffect, useRef } from "react";
import { useWorkspace } from "@/store/workspace";
import { showContextMenu } from "@/components/ui/ContextMenu";
import { movePath, moveToTrash, openFile } from "@/actions/files";
import { basename, join } from "@/lib/path";
import { TreeChildren, DRAG_TYPE } from "./TreeNode";
import { treeMenuItems } from "./treeMenu";

/** The workspace tree, with keyboard navigation (arrows, Enter to rename, ⌘⌫ to trash). */
export function FileTree() {
  const root = useWorkspace((s) => s.root);
  const selected = useWorkspace((s) => s.selected);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selected || !ref.current) return;
    const el = ref.current.querySelector<HTMLElement>(`[data-path="${CSS.escape(selected)}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  if (!root) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    const workspace = useWorkspace.getState();
    if (!ref.current || workspace.renaming || workspace.creating) return;
    const items = [...ref.current.querySelectorAll<HTMLElement>("[data-path]")];
    const index = items.findIndex((el) => el.dataset.path === workspace.selected);
    const current = index >= 0 ? items[index].dataset.path! : null;
    const isDir = index >= 0 && items[index].hasAttribute("aria-expanded");

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = items[Math.max(0, Math.min(items.length - 1, index + (e.key === "ArrowDown" ? 1 : -1)))];
      if (next) {
        workspace.select(next.dataset.path!);
        if (!next.hasAttribute("aria-expanded")) openFile(next.dataset.path!, { preview: true });
      }
    } else if (e.key === "ArrowRight" && current && isDir) {
      e.preventDefault();
      workspace.setExpanded(current, true);
    } else if (e.key === "ArrowLeft" && current) {
      e.preventDefault();
      if (isDir && workspace.expanded[current]) workspace.setExpanded(current, false);
      else {
        const parent = current.slice(0, current.lastIndexOf("/"));
        if (parent.length > root.length) workspace.select(parent);
      }
    } else if (e.key === "Enter" && current) {
      e.preventDefault();
      workspace.startRename(current);
    } else if (e.key === "Backspace" && e.metaKey && current) {
      e.preventDefault();
      void moveToTrash([current]);
    } else if (e.key === " " && current && !isDir) {
      e.preventDefault();
      openFile(current);
    }
  };

  return (
    <div
      ref={ref}
      role="tree"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onContextMenu={(e) => showContextMenu(e, treeMenuItems(null))}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(DRAG_TYPE)) e.preventDefault();
      }}
      onDrop={(e) => {
        const from = e.dataTransfer.getData(DRAG_TYPE);
        if (from) void movePath(from, join(root, basename(from)));
      }}
      className="min-h-full pb-8 pt-0.5 outline-none"
    >
      <TreeChildren path={root} depth={0} />
    </div>
  );
}
