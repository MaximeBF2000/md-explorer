import {
  FilePlus, FolderPlus, Pencil, Copy, Trash2, FolderSearch, ExternalLink, ClipboardCopy, AppWindow,
} from "lucide-react";
import type { MenuItem } from "@/components/ui/ContextMenu";
import type { FileEntry } from "@/lib/tauri/fs";
import { useWorkspace } from "@/store/workspace";
import { appWindow } from "@/lib/tauri/app";
import { dirname, relative } from "@/lib/path";
import {
  copyText, createUntitledNote, duplicatePath, moveToTrash, openWithDefaultApp, revealInFinder,
} from "@/actions/files";

/** The right-click menu for a tree item (or for the empty area, when `entry` is null). */
export function treeMenuItems(entry: FileEntry | null): MenuItem[] {
  const workspace = useWorkspace.getState();
  const root = workspace.root!;
  const folder = entry ? (entry.isDir ? entry.path : dirname(entry.path)) : root;
  const items: MenuItem[] = [
    { label: "New Note", icon: <FilePlus />, shortcut: "⌘N", onSelect: () => void createUntitledNote(folder) },
    { label: "New File…", icon: <FilePlus />, onSelect: () => workspace.startCreate(folder, "file") },
    { label: "New Folder…", icon: <FolderPlus />, onSelect: () => workspace.startCreate(folder, "folder") },
  ];
  if (!entry) {
    items.push(
      { type: "separator" },
      { label: "Reveal in Finder", icon: <FolderSearch />, onSelect: () => revealInFinder(root) },
    );
    return items;
  }
  items.push(
    { type: "separator" },
    { label: "Rename", icon: <Pencil />, shortcut: "↩", onSelect: () => workspace.startRename(entry.path) },
    { label: "Duplicate", icon: <Copy />, onSelect: () => void duplicatePath(entry.path) },
    { type: "separator" },
    { label: "Reveal in Finder", icon: <FolderSearch />, onSelect: () => revealInFinder(entry.path) },
    entry.isDir
      ? { label: "Open in New Window", icon: <AppWindow />, onSelect: () => void appWindow.openInWindow(entry.path) }
      : { label: "Open with Default App", icon: <ExternalLink />, onSelect: () => openWithDefaultApp(entry.path) },
    { label: "Copy Path", icon: <ClipboardCopy />, onSelect: () => void copyText(entry.path, "Path copied") },
    { label: "Copy Relative Path", icon: <ClipboardCopy />, onSelect: () => void copyText(relative(root, entry.path), "Path copied") },
    { type: "separator" },
    { label: "Move to Trash", icon: <Trash2 />, shortcut: "⌘⌫", danger: true, onSelect: () => void moveToTrash([entry.path]) },
  );
  return items;
}
