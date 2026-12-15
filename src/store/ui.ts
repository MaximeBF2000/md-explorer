import { create } from "zustand";
import { uid } from "@/lib/format";

export interface Toast {
  id: string;
  message: string;
  tone: "info" | "error" | "success";
}

/** A request to highlight text once a file is shown (from a search result). */
export interface PendingFind {
  path: string;
  query: string;
  line?: number;
}

interface UiStore {
  sidebarVisible: boolean;
  sidebarWidth: number;
  spotlightOpen: boolean;
  findOpen: boolean;
  settingsOpen: boolean;
  settingsSection: string | null;
  toasts: Toast[];
  pendingFind: PendingFind | null;

  toggleSidebar: () => void;
  setSidebarWidth: (width: number) => void;
  setSpotlight: (open: boolean) => void;
  setFind: (open: boolean) => void;
  openSettings: (section?: string) => void;
  closeSettings: () => void;
  toast: (message: string, tone?: Toast["tone"]) => void;
  dismissToast: (id: string) => void;
  setPendingFind: (pending: PendingFind | null) => void;
}

const SIDEBAR_KEY = "mdx.sidebar";
const savedSidebar = (() => {
  try {
    return JSON.parse(localStorage.getItem(SIDEBAR_KEY) ?? "{}") as { visible?: boolean; width?: number };
  } catch {
    return {};
  }
})();

export const useUi = create<UiStore>((set, get) => ({
  sidebarVisible: savedSidebar.visible ?? true,
  sidebarWidth: savedSidebar.width ?? 260,
  spotlightOpen: false,
  findOpen: false,
  settingsOpen: false,
  settingsSection: null,
  toasts: [],
  pendingFind: null,

  toggleSidebar() {
    const sidebarVisible = !get().sidebarVisible;
    set({ sidebarVisible });
    localStorage.setItem(SIDEBAR_KEY, JSON.stringify({ visible: sidebarVisible, width: get().sidebarWidth }));
  },
  setSidebarWidth(width) {
    const sidebarWidth = Math.round(Math.min(480, Math.max(180, width)));
    set({ sidebarWidth });
    localStorage.setItem(SIDEBAR_KEY, JSON.stringify({ visible: get().sidebarVisible, width: sidebarWidth }));
  },
  setSpotlight: (spotlightOpen) => set({ spotlightOpen }),
  setFind: (findOpen) => set({ findOpen }),
  openSettings: (section) => set({ settingsOpen: true, settingsSection: section ?? null }),
  closeSettings: () => set({ settingsOpen: false }),
  toast(message, tone = "info") {
    const id = uid("toast");
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }));
    setTimeout(() => get().dismissToast(id), tone === "error" ? 6000 : 3200);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setPendingFind: (pendingFind) => set({ pendingFind }),
}));
