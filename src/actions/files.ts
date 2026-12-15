/** File operations that update the tree, the tabs and the user at once. */

import { fs } from "@/lib/tauri/fs";
import { system } from "@/lib/tauri/app";
import { basename, dirname, extname, join } from "@/lib/path";
import { fileKind } from "@/lib/fileKinds";
import { useWorkspace } from "@/store/workspace";
import { useTabs } from "@/store/tabs";
import { useUi } from "@/store/ui";

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const toastError = (e: unknown) => useUi.getState().toast(errorText(e), "error");

export function openFile(path: string, options: { preview?: boolean } = {}) {
  useTabs.getState().open(path, options);
  useWorkspace.getState().select(path);
}

/** Creates a file in `parent` and opens it. `name` may omit ".md". */
export async function createFile(parent: string, name: string): Promise<string | null> {
  const trimmed = name.trim();
  if (!trimmed) return null;
  const fileName = extname(trimmed) ? trimmed : `${trimmed}.md`;
  try {
    const initial = fileKind(fileName) === "markdown" ? `# ${trimmed.replace(/\.md$/i, "")}\n\n` : "";
    const path = await fs.createFile(join(parent, fileName), initial);
    await useWorkspace.getState().loadDir(parent);
    openFile(path);
    return path;
  } catch (e) {
    toastError(e);
    return null;
  }
}

/** Creates "Untitled.md" (or "Untitled 2.md"…) and opens it ready to type. */
export async function createUntitledNote(parent: string): Promise<void> {
  try {
    const path = await fs.createFile(join(parent, "Untitled.md"), "");
    await useWorkspace.getState().loadDir(parent);
    await useWorkspace.getState().revealPath(path);
    openFile(path);
  } catch (e) {
    toastError(e);
  }
}

export async function createFolder(parent: string, name: string): Promise<string | null> {
  if (!name.trim()) return null;
  try {
    const path = await fs.createDir(join(parent, name.trim()));
    await useWorkspace.getState().loadDir(parent);
    useWorkspace.getState().setExpanded(path, true);
    return path;
  } catch (e) {
    toastError(e);
    return null;
  }
}

export async function renamePath(path: string, newName: string): Promise<string | null> {
  const name = newName.trim();
  if (!name || name === basename(path)) return null;
  if (name.includes("/")) {
    useUi.getState().toast("Names cannot contain “/”.", "error");
    return null;
  }
  return movePath(path, join(dirname(path), name));
}

export async function movePath(from: string, to: string): Promise<string | null> {
  if (from === to) return null;
  try {
    const result = await fs.rename(from, to);
    useTabs.getState().renamePath(from, result);
    const workspace = useWorkspace.getState();
    if (workspace.expanded[from]) {
      workspace.setExpanded(from, false);
      workspace.setExpanded(result, true);
    }
    await Promise.all([workspace.loadDir(dirname(from)), workspace.loadDir(dirname(result))]);
    workspace.select(result);
    return result;
  } catch (e) {
    toastError(e);
    return null;
  }
}

export async function moveToTrash(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  try {
    await fs.trash(paths);
    useTabs.getState().removePaths(paths);
    const parents = [...new Set(paths.map(dirname))];
    await Promise.all(parents.map((p) => useWorkspace.getState().loadDir(p)));
    const label = paths.length === 1 ? `“${basename(paths[0])}”` : `${paths.length} items`;
    useUi.getState().toast(`Moved ${label} to the Trash`);
  } catch (e) {
    toastError(e);
  }
}

export async function duplicatePath(path: string): Promise<void> {
  try {
    const copy = await fs.duplicate(path);
    await useWorkspace.getState().loadDir(dirname(path));
    useWorkspace.getState().select(copy);
  } catch (e) {
    toastError(e);
  }
}

export function revealInFinder(path: string) {
  system.reveal(path).catch(toastError);
}

export function openWithDefaultApp(path: string) {
  system.openDefault(path).catch(toastError);
}

export async function copyText(text: string, label = "Copied") {
  await navigator.clipboard.writeText(text);
  useUi.getState().toast(label, "success");
}
