import { memo, useState } from "react";
import clsx from "clsx";
import { ChevronRight } from "lucide-react";
import type { FileEntry } from "@/lib/tauri/fs";
import { useWorkspace } from "@/store/workspace";
import { useTabs } from "@/store/tabs";
import { showContextMenu } from "@/components/ui/ContextMenu";
import { createFile, createFolder, movePath, openFile, renamePath } from "@/actions/files";
import { basename, isInside, join } from "@/lib/path";
import { FileIcon } from "./FileIcon";
import { InlineNameInput } from "./InlineNameInput";
import { treeMenuItems } from "./treeMenu";

export const INDENT = 14;
export const DRAG_TYPE = "application/x-mdx-path";

interface TreeNodeProps {
  entry: FileEntry;
  depth: number;
}

export const TreeNode = memo(function TreeNode({ entry, depth }: TreeNodeProps) {
  const expanded = useWorkspace((s) => !!s.expanded[entry.path]);
  const selected = useWorkspace((s) => s.selected === entry.path);
  const renaming = useWorkspace((s) => s.renaming === entry.path);
  const isActive = useTabs((s) => s.active === entry.path);
  const dirty = useTabs((s) => !!s.dirty[entry.path]);
  const [dropTarget, setDropTarget] = useState(false);

  const onClick = (e: React.MouseEvent) => {
    const workspace = useWorkspace.getState();
    workspace.select(entry.path);
    if (entry.isDir) workspace.toggle(entry.path);
    else openFile(entry.path, { preview: e.detail < 2 });
  };

  const dropProps = entry.isDir
    ? {
        onDragOver: (e: React.DragEvent) => {
          if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
          e.preventDefault();
          e.stopPropagation();
          setDropTarget(true);
        },
        onDragLeave: () => setDropTarget(false),
        onDrop: (e: React.DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          setDropTarget(false);
          const from = e.dataTransfer.getData(DRAG_TYPE);
          if (from && !isInside(from, entry.path)) void movePath(from, join(entry.path, basename(from)));
        },
      }
    : {};

  return (
    <div {...dropProps}>
      <div
        role="treeitem"
        aria-expanded={entry.isDir ? expanded : undefined}
        data-path={entry.path}
        draggable={!renaming}
        onDragStart={(e) => {
          e.dataTransfer.setData(DRAG_TYPE, entry.path);
          e.dataTransfer.setData("text/plain", entry.path);
          e.dataTransfer.effectAllowed = "move";
        }}
        onClick={onClick}
        onContextMenu={(e) => {
          useWorkspace.getState().select(entry.path);
          showContextMenu(e, treeMenuItems(entry));
        }}
        className={clsx(
          "group mx-1.5 flex h-[26px] items-center gap-1.5 rounded-md pr-2 text-[13px]",
          selected || isActive ? "bg-active text-fg" : "text-fg/85 hover:bg-hover",
          dropTarget && "ring-1 ring-accent ring-inset bg-accent-soft",
        )}
        style={{ paddingLeft: 6 + depth * INDENT }}
      >
        <span className="flex w-3.5 shrink-0 justify-center text-faint">
          {entry.isDir && (
            <ChevronRight className={clsx("h-3.5 w-3.5 transition-transform duration-100", expanded && "rotate-90")} />
          )}
        </span>
        <FileIcon path={entry.path} isDir={entry.isDir} open={expanded} />
        {renaming ? (
          <InlineNameInput
            initial={entry.name}
            selectStem={!entry.isDir}
            onSubmit={(name) => {
              useWorkspace.getState().startRename(null);
              void renamePath(entry.path, name);
            }}
            onCancel={() => useWorkspace.getState().startRename(null)}
          />
        ) : (
          <span className="flex-1 truncate">{displayName(entry)}</span>
        )}
        {dirty && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-fg/50" />}
      </div>
      {entry.isDir && expanded && <TreeChildren path={entry.path} depth={depth + 1} />}
    </div>
  );
});

/** Markdown notes show without their extension, like note apps do. */
function displayName(entry: FileEntry) {
  if (!entry.isDir && /\.md$/i.test(entry.name)) return entry.name.slice(0, -3);
  return entry.name;
}

export function TreeChildren({ path, depth }: { path: string; depth: number }) {
  const children = useWorkspace((s) => s.children[path]);
  const creating = useWorkspace((s) => (s.creating?.parent === path ? s.creating : null));

  return (
    <div role="group">
      {creating && (
        <div className="mx-1.5 flex h-[26px] items-center gap-1.5 pr-2" style={{ paddingLeft: 6 + depth * INDENT }}>
          <span className="w-3.5" />
          <FileIcon path={creating.kind === "folder" ? "" : "new.md"} isDir={creating.kind === "folder"} />
          <InlineNameInput
            initial=""
            onSubmit={(name) => {
              useWorkspace.getState().cancelCreate();
              void (creating.kind === "folder" ? createFolder(path, name) : createFile(path, name));
            }}
            onCancel={() => useWorkspace.getState().cancelCreate()}
          />
        </div>
      )}
      {children === undefined ? (
        <div className="h-[26px]" />
      ) : children.length === 0 && !creating ? (
        <div className="flex h-[26px] items-center text-[12px] text-faint" style={{ paddingLeft: 26 + depth * INDENT }}>
          Empty
        </div>
      ) : (
        children.map((child) => <TreeNode key={child.path} entry={child} depth={depth} />)
      )}
    </div>
  );
}
