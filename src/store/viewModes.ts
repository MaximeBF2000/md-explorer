import { create } from "zustand";
import type { MarkdownMode } from "./settings";

/** Rich (rendered / table) or raw text view, per open file. */
interface ViewModesStore {
  modes: Record<string, MarkdownMode>;
  set: (path: string, mode: MarkdownMode) => void;
}

export const useViewModes = create<ViewModesStore>((set) => ({
  modes: {},
  set: (path, mode) => set((s) => ({ modes: { ...s.modes, [path]: mode } })),
}));
