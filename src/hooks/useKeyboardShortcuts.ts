import { useEffect } from "react";
import { runCommand } from "@/lib/commands";

/**
 * Shortcuts that the menu bar cannot show (or that must work while a text field has focus).
 * Menu-bar shortcuts (⌘K, ⌘F, ⌘L…) arrive as "menu" events instead.
 */
const SHORTCUTS: { key: string; meta?: boolean; shift?: boolean; alt?: boolean; command: string }[] = [
  { key: "p", meta: true, command: "search-workspace" },
  { key: "]", meta: true, shift: true, command: "next-tab" },
  { key: "[", meta: true, shift: true, command: "previous-tab" },
];

export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      for (const shortcut of SHORTCUTS) {
        if (
          e.key.toLowerCase() === shortcut.key &&
          !!shortcut.meta === e.metaKey &&
          !!shortcut.shift === e.shiftKey &&
          !!shortcut.alt === e.altKey
        ) {
          e.preventDefault();
          runCommand(shortcut.command);
          return;
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
