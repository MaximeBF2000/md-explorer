import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ThemePreference = "system" | "light" | "dark";
export type MarkdownMode = "rich" | "raw";

export interface Settings {
  theme: ThemePreference;
  /** Size of the whole interface, 1 = 100%. */
  uiScale: number;
  /** Size of note text, on top of the interface size. */
  fontScale: number;
  showHidden: boolean;
  defaultMarkdownMode: MarkdownMode;
  wideEditor: boolean;
  /** Line numbers in raw markdown. */
  lineNumbers: boolean;
  spellcheck: boolean;
  ollamaUrl: string;
  aiModel: string;
  /** Empty means "find it automatically". */
  speechModelPath: string;
  recentWorkspaces: string[];
  restoreLastWorkspace: boolean;
}

interface SettingsStore extends Settings {
  update: (patch: Partial<Settings>) => void;
  addRecentWorkspace: (root: string) => void;
  removeRecentWorkspace: (root: string) => void;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  uiScale: 1.15,
  fontScale: 1,
  showHidden: false,
  defaultMarkdownMode: "rich",
  wideEditor: false,
  lineNumbers: false,
  spellcheck: true,
  ollamaUrl: "http://localhost:11434",
  aiModel: "qwen4:35b",
  speechModelPath: "",
  recentWorkspaces: [],
  restoreLastWorkspace: true,
};

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      update: (patch) => set(patch),
      addRecentWorkspace: (root) =>
        set((s) => ({ recentWorkspaces: [root, ...s.recentWorkspaces.filter((r) => r !== root)].slice(0, 12) })),
      removeRecentWorkspace: (root) =>
        set((s) => ({ recentWorkspaces: s.recentWorkspaces.filter((r) => r !== root) })),
    }),
    {
      name: "mdx.settings",
      // Other windows share these settings: pick up their changes.
      partialize: ({ update: _u, addRecentWorkspace: _a, removeRecentWorkspace: _r, ...rest }) => rest,
    },
  ),
);

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === "mdx.settings") void useSettings.persist.rehydrate();
  });
}
