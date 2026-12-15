import { create } from "zustand";
import type { SuggestionProps } from "@tiptap/suggestion";
import type { SlashItem } from "../extensions/slashItems";

interface SlashMenuState {
  props: SuggestionProps<SlashItem> | null;
  index: number;
  open: (props: SuggestionProps<SlashItem>) => void;
  update: (props: SuggestionProps<SlashItem>) => void;
  close: () => void;
  select: (index: number) => void;
  keyDown: (event: KeyboardEvent) => boolean;
}

/** State of the slash menu, shared between the editor plugin and the React menu. */
export const useSlashMenu = create<SlashMenuState>((set, get) => ({
  props: null,
  index: 0,
  open: (props) => set({ props, index: 0 }),
  update: (props) => set((s) => ({ props, index: Math.min(s.index, Math.max(0, props.items.length - 1)) })),
  close: () => set({ props: null, index: 0 }),
  select(index) {
    const { props } = get();
    const item = props?.items[index];
    if (props && item) props.command(item);
  },
  keyDown(event) {
    const { props, index } = get();
    if (!props) return false;
    const count = props.items.length;
    if (event.key === "ArrowDown") {
      set({ index: count ? (index + 1) % count : 0 });
      return true;
    }
    if (event.key === "ArrowUp") {
      set({ index: count ? (index - 1 + count) % count : 0 });
      return true;
    }
    if (event.key === "Enter" || event.key === "Tab") {
      if (count === 0) return false;
      get().select(index);
      return true;
    }
    if (event.key === "Escape") {
      get().close();
      return true;
    }
    return false;
  },
}));
