import { create } from "zustand";
import { isInside } from "@/lib/path";

export interface Tab {
  path: string;
  /** A preview tab is replaced by the next file opened with a single click. */
  preview: boolean;
}

interface TabsStore {
  tabs: Tab[];
  active: string | null;
  dirty: Record<string, boolean>;
  /** Recently opened files, newest first (for the search palette). */
  recent: string[];

  open: (path: string, options?: { preview?: boolean }) => void;
  pin: (path: string) => void;
  close: (path: string) => void;
  closeOthers: (path: string) => void;
  closeAll: () => void;
  activate: (path: string) => void;
  cycle: (direction: 1 | -1) => void;
  setDirty: (path: string, dirty: boolean) => void;
  /** Follows a rename or move of a file or folder. */
  renamePath: (from: string, to: string) => void;
  /** Closes tabs for deleted files or folders. */
  removePaths: (paths: string[]) => void;
  move: (from: number, to: number) => void;
  reset: (tabs?: Tab[], active?: string | null) => void;
}

const remap = (path: string, from: string, to: string) =>
  isInside(from, path) ? to + path.slice(from.length) : path;

export const useTabs = create<TabsStore>((set, get) => ({
  tabs: [],
  active: null,
  dirty: {},
  recent: [],

  open(path, options = {}) {
    const preview = options.preview ?? false;
    set((s) => {
      const recent = [path, ...s.recent.filter((r) => r !== path)].slice(0, 30);
      const existing = s.tabs.find((t) => t.path === path);
      if (existing) {
        const tabs = preview ? s.tabs : s.tabs.map((t) => (t.path === path ? { ...t, preview: false } : t));
        return { tabs, active: path, recent };
      }
      const tab = { path, preview };
      const previewIndex = s.tabs.findIndex((t) => t.preview && !s.dirty[t.path]);
      const activeIndex = s.tabs.findIndex((t) => t.path === s.active);
      let tabs: Tab[];
      if (preview && previewIndex !== -1) {
        tabs = s.tabs.map((t, i) => (i === previewIndex ? tab : t));
      } else {
        tabs = [...s.tabs];
        tabs.splice(activeIndex === -1 ? tabs.length : activeIndex + 1, 0, tab);
      }
      return { tabs, active: path, recent };
    });
  },

  pin: (path) => set((s) => ({ tabs: s.tabs.map((t) => (t.path === path ? { ...t, preview: false } : t)) })),

  close(path) {
    set((s) => {
      const index = s.tabs.findIndex((t) => t.path === path);
      if (index === -1) return s;
      const tabs = s.tabs.filter((t) => t.path !== path);
      let active = s.active;
      if (active === path) active = tabs[Math.min(index, tabs.length - 1)]?.path ?? null;
      const dirty = { ...s.dirty };
      delete dirty[path];
      return { tabs, active, dirty };
    });
  },

  closeOthers: (path) => set((s) => ({ tabs: s.tabs.filter((t) => t.path === path), active: path })),
  closeAll: () => set({ tabs: [], active: null, dirty: {} }),
  activate: (path) => set({ active: path }),

  cycle(direction) {
    const { tabs, active } = get();
    if (tabs.length < 2) return;
    const index = tabs.findIndex((t) => t.path === active);
    const next = tabs[(index + direction + tabs.length) % tabs.length];
    set({ active: next.path });
  },

  setDirty(path, dirty) {
    if (!!get().dirty[path] === dirty) return;
    set((s) => ({
      dirty: { ...s.dirty, [path]: dirty },
      // Editing a preview tab keeps it.
      tabs: dirty ? s.tabs.map((t) => (t.path === path ? { ...t, preview: false } : t)) : s.tabs,
    }));
  },

  renamePath(from, to) {
    set((s) => ({
      tabs: s.tabs.map((t) => ({ ...t, path: remap(t.path, from, to) })),
      active: s.active ? remap(s.active, from, to) : null,
      recent: s.recent.map((r) => remap(r, from, to)),
      dirty: Object.fromEntries(Object.entries(s.dirty).map(([k, v]) => [remap(k, from, to), v])),
    }));
  },

  removePaths(paths) {
    const gone = (p: string) => paths.some((d) => isInside(d, p));
    const { tabs, active } = get();
    const remaining = tabs.filter((t) => !gone(t.path));
    if (remaining.length === tabs.length) return;
    set({
      tabs: remaining,
      active: active && gone(active) ? remaining[remaining.length - 1]?.path ?? null : active,
      recent: get().recent.filter((r) => !gone(r)),
    });
  },

  move(from, to) {
    set((s) => {
      const tabs = [...s.tabs];
      const [tab] = tabs.splice(from, 1);
      tabs.splice(to, 0, tab);
      return { tabs };
    });
  },

  reset: (tabs = [], active = null) => set({ tabs, active, dirty: {} }),
}));
