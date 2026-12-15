import { create } from "zustand";
import { fs, type FileEntry } from "@/lib/tauri/fs";
import { dirname, isInside } from "@/lib/path";
import { useSettings } from "./settings";

export type NewItemKind = "file" | "folder";

interface WorkspaceStore {
  root: string | null;
  /** Loaded directory listings, by folder path. */
  children: Record<string, FileEntry[]>;
  expanded: Record<string, boolean>;
  selected: string | null;
  renaming: string | null;
  creating: { parent: string; kind: NewItemKind } | null;

  setRoot: (root: string | null) => Promise<void>;
  loadDir: (path: string) => Promise<void>;
  /** Reloads the folders affected by changed paths. */
  refreshForChanges: (paths: string[], all?: boolean) => Promise<void>;
  toggle: (path: string) => void;
  setExpanded: (path: string, open: boolean) => void;
  revealPath: (path: string) => Promise<void>;
  collapseAll: () => void;
  select: (path: string | null) => void;
  startRename: (path: string | null) => void;
  startCreate: (parent: string, kind: NewItemKind) => void;
  cancelCreate: () => void;
}

const expandedKey = (root: string) => `mdx.expanded:${root}`;

function persistExpanded(root: string | null, expanded: Record<string, boolean>) {
  if (!root) return;
  const open = Object.keys(expanded).filter((k) => expanded[k]);
  localStorage.setItem(expandedKey(root), JSON.stringify(open));
}

export const useWorkspace = create<WorkspaceStore>((set, get) => ({
  root: null,
  children: {},
  expanded: {},
  selected: null,
  renaming: null,
  creating: null,

  async setRoot(root) {
    let expanded: Record<string, boolean> = {};
    if (root) {
      try {
        const saved: string[] = JSON.parse(localStorage.getItem(expandedKey(root)) ?? "[]");
        expanded = Object.fromEntries(saved.map((p) => [p, true]));
      } catch {
        expanded = {};
      }
    }
    set({ root, children: {}, expanded, selected: null, renaming: null, creating: null });
    if (!root) return;
    await get().loadDir(root);
    await Promise.all(Object.keys(expanded).map((p) => get().loadDir(p)));
  },

  async loadDir(path) {
    try {
      const entries = await fs.listDir(path, useSettings.getState().showHidden);
      set((s) => ({ children: { ...s.children, [path]: entries } }));
    } catch {
      // The folder vanished: forget it.
      set((s) => {
        const children = { ...s.children };
        delete children[path];
        return { children };
      });
    }
  },

  async refreshForChanges(paths, all = false) {
    const { children, root } = get();
    const loaded = Object.keys(children);
    const targets = all
      ? loaded
      : loaded.filter((dir) => paths.some((p) => dirname(p) === dir || p === dir));
    if (root && targets.length === 0 && paths.some((p) => dirname(p) === root)) targets.push(root);
    await Promise.all([...new Set(targets)].map((dir) => get().loadDir(dir)));
  },

  toggle(path) {
    get().setExpanded(path, !get().expanded[path]);
  },

  setExpanded(path, open) {
    const expanded = { ...get().expanded, [path]: open };
    set({ expanded });
    persistExpanded(get().root, expanded);
    if (open && !get().children[path]) void get().loadDir(path);
  },

  async revealPath(path) {
    const { root } = get();
    if (!root || !isInside(root, path)) return;
    const expanded = { ...get().expanded };
    let dir = dirname(path);
    const toLoad: string[] = [];
    while (dir.length > root.length) {
      expanded[dir] = true;
      toLoad.push(dir);
      dir = dirname(dir);
    }
    set({ expanded, selected: path });
    persistExpanded(root, expanded);
    await Promise.all(toLoad.filter((d) => !get().children[d]).map((d) => get().loadDir(d)));
  },

  collapseAll() {
    set({ expanded: {} });
    persistExpanded(get().root, {});
  },

  select: (selected) => set({ selected }),
  startRename: (renaming) => set({ renaming }),
  startCreate(parent, kind) {
    const { root } = get();
    if (parent !== root) get().setExpanded(parent, true);
    set({ creating: { parent, kind } });
  },
  cancelCreate: () => set({ creating: null }),
}));
