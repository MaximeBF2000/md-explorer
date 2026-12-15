import { useEffect } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ContextMenuHost } from "@/components/ui/ContextMenu";
import { Toasts } from "@/components/ui/Toasts";
import { Spotlight } from "@/components/search/Spotlight";
import { SettingsModal } from "@/components/settings/SettingsModal";
import { SlashMenu } from "@/components/markdown/menus/SlashMenu";
import { LinkPrompt } from "@/components/markdown/menus/LinkPrompt";
import { AiPanel } from "@/components/markdown/ai/AiPanel";
import { DictationOverlay } from "@/components/dictation/DictationOverlay";
import { useApplyTheme } from "@/hooks/useTheme";
import { useWindowEvents } from "@/hooks/useWindowEvents";
import { useAppCommands } from "@/hooks/useAppCommands";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useSettings } from "@/store/settings";
import { useWorkspace } from "@/store/workspace";
import { useTabs } from "@/store/tabs";
import { windowInit } from "@/lib/tauri/app";
import { documentRegistry } from "@/lib/documents";
import { openWorkspace, saveSession } from "@/actions/workspace";
import { dictation } from "@/lib/tauri/dictation";

export function App() {
  useApplyTheme();
  useWindowEvents();
  useAppCommands();
  useKeyboardShortcuts();
  useStartup();
  useSessionPersistence();
  useHiddenFilesRefresh();

  return (
    <>
      <AppShell />
      <Spotlight />
      <SettingsModal />
      <SlashMenu />
      <LinkPrompt />
      <AiPanel />
      <DictationOverlay />
      <ContextMenuHost />
      <Toasts />
    </>
  );
}

/** Opens whatever this window was created for. */
function useStartup() {
  useEffect(() => {
    const init = windowInit();
    const { recentWorkspaces, restoreLastWorkspace, speechModelPath } = useSettings.getState();
    if (init.root) void openWorkspace(init.root, init.file);
    else if (init.restore && restoreLastWorkspace && recentWorkspaces[0]) void openWorkspace(recentWorkspaces[0]);
    // Warm up the speech model in the background so the first dictation is instant.
    window.setTimeout(() => void dictation.preload(speechModelPath).catch(() => {}), 4000);
  }, []);
}

/** Remembers open tabs, and saves pending edits when the window goes away. */
function useSessionPersistence() {
  useEffect(() => {
    const unsubscribe = useTabs.subscribe((state, previous) => {
      if (state.tabs !== previous.tabs || state.active !== previous.active) saveSession();
    });
    const onUnload = () => {
      saveSession();
      void documentRegistry.flushAll();
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") void documentRegistry.flushAll();
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      unsubscribe();
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);
}

/** Reloads the tree when "show hidden files" changes. */
function useHiddenFilesRefresh() {
  const showHidden = useSettings((s) => s.showHidden);
  useEffect(() => {
    void useWorkspace.getState().refreshForChanges([], true);
  }, [showHidden]);
}
