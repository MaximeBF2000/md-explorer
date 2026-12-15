import { useEffect } from "react";
import { registerCommands, type Command } from "@/lib/commands";
import { useUi } from "@/store/ui";
import { useTabs } from "@/store/tabs";
import { useWorkspace } from "@/store/workspace";
import { DEFAULT_SETTINGS, useSettings } from "@/store/settings";
import { useViewModes } from "@/store/viewModes";
import { documentRegistry } from "@/lib/documents";
import { fileKind } from "@/lib/fileKinds";
import { dirname } from "@/lib/path";
import { appWindow } from "@/lib/tauri/app";
import { toggleTheme } from "./useTheme";
import { closeTab } from "@/actions/tabs";
import { createUntitledNote, revealInFinder } from "@/actions/files";
import { chooseAndOpenFolder, closeWorkspace } from "@/actions/workspace";
import { toggleDictation } from "@/components/dictation/dictationStore";
import { editorRegistry } from "@/components/markdown/editorRegistry";
import { openAiPanel } from "@/components/markdown/ai/aiStore";

/** ⌘+ / ⌘− / ⌘0 scale the whole interface, like a browser. */
const zoom = (delta: number | null) => {
  const { uiScale, update } = useSettings.getState();
  const next = delta === null ? DEFAULT_SETTINGS.uiScale : Math.min(1.8, Math.max(0.8, uiScale + delta));
  update({ uiScale: Math.round(next * 100) / 100 });
};

/** The folder new items go into: the selected folder, the active file's folder, or the root. */
function targetFolder(): string | null {
  const { root, selected, children } = useWorkspace.getState();
  if (!root) return null;
  if (selected) {
    const isDir = Object.values(children).some((list) => list.some((e) => e.path === selected && e.isDir));
    return isDir ? selected : dirname(selected);
  }
  const active = useTabs.getState().active;
  return active ? dirname(active) : root;
}

/** Registers every app command (menu bar, shortcuts and the ">" palette). */
export function useAppCommands() {
  useEffect(() => {
    const active = () => useTabs.getState().active;
    const commands: Command[] = [
      { id: "search-workspace", title: "Search Files and Notes", shortcut: "⌘K", run: () => useUi.getState().setSpotlight(!useUi.getState().spotlightOpen) },
      { id: "find-in-file", title: "Find in File", shortcut: "⌘F", run: () => active() && useUi.getState().setFind(true) },
      { id: "toggle-theme", title: "Toggle Dark Mode", shortcut: "⌘L", run: toggleTheme },
      { id: "toggle-sidebar", title: "Toggle Sidebar", shortcut: "⌘\\", run: () => useUi.getState().toggleSidebar() },
      {
        id: "toggle-raw",
        title: "Toggle Raw / Preview",
        shortcut: "⌘E",
        run: () => {
          const path = active();
          if (!path) return;
          const kind = fileKind(path);
          if (kind !== "markdown" && kind !== "csv") return;
          const fallback = kind === "csv" ? "rich" : useSettings.getState().defaultMarkdownMode;
          const current = useViewModes.getState().modes[path] ?? fallback;
          useViewModes.getState().set(path, current === "rich" ? "raw" : "rich");
        },
      },
      {
        id: "new-note",
        title: "New Note",
        shortcut: "⌘N",
        run: () => {
          const folder = targetFolder();
          if (folder) void createUntitledNote(folder);
        },
      },
      {
        id: "new-folder",
        title: "New Folder",
        run: () => {
          const folder = targetFolder();
          if (folder) useWorkspace.getState().startCreate(folder, "folder");
        },
      },
      { id: "new-window", title: "New Window", shortcut: "⌘⇧N", run: () => void appWindow.newWindow() },
      { id: "open-folder", title: "Open Folder…", shortcut: "⌘O", run: () => void chooseAndOpenFolder() },
      { id: "close-folder", title: "Close Folder", run: () => void closeWorkspace() },
      {
        id: "save",
        title: "Save",
        shortcut: "⌘S",
        run: () => void documentRegistry.flush(active()),
      },
      {
        id: "close-tab",
        title: "Close Tab",
        shortcut: "⌘W",
        run: () => {
          const path = active();
          if (path) void closeTab(path);
          else void documentRegistry.flushAll().then(() => appWindow.close());
        },
      },
      { id: "next-tab", title: "Next Tab", shortcut: "⌘⌥→", run: () => useTabs.getState().cycle(1) },
      { id: "previous-tab", title: "Previous Tab", shortcut: "⌘⌥←", run: () => useTabs.getState().cycle(-1) },
      {
        id: "reveal-active",
        title: "Reveal Active File in Sidebar",
        shortcut: "⌘⇧E",
        run: () => {
          const path = active();
          if (!path) return;
          if (!useUi.getState().sidebarVisible) useUi.getState().toggleSidebar();
          void useWorkspace.getState().revealPath(path);
        },
      },
      { id: "reveal-finder", title: "Reveal Active File in Finder", run: () => active() && revealInFinder(active()!) },
      {
        id: "dictate",
        title: "Start / Stop Dictation",
        shortcut: "⌘D",
        run: () => {
          const path = active();
          if (path && fileKind(path) === "markdown") toggleDictation(path);
        },
      },
      {
        id: "ask-ai",
        title: "Ask AI",
        run: () => {
          const editor = editorRegistry.get(active());
          if (editor) openAiPanel(editor, "edit");
        },
      },
      { id: "zoom-in", title: "Zoom In", shortcut: "⌘+", run: () => zoom(0.1) },
      { id: "zoom-out", title: "Zoom Out", shortcut: "⌘−", run: () => zoom(-0.1) },
      { id: "zoom-reset", title: "Actual Size", shortcut: "⌘0", run: () => zoom(null) },
      { id: "settings", title: "Settings", shortcut: "⌘,", run: () => useUi.getState().openSettings() },
      { id: "install-shell", title: "Install Shell Command & Finder Action", run: () => useUi.getState().openSettings("integration") },
      {
        id: "toggle-hidden",
        title: "Toggle Hidden Files",
        run: () => {
          const { showHidden, update } = useSettings.getState();
          update({ showHidden: !showHidden });
        },
      },
    ];
    return registerCommands(commands);
  }, []);
}
