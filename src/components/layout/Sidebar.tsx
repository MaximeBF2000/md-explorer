import { FilePlus, FolderPlus, Search, ChevronsDownUp, Settings, Moon, Sun, PanelLeftClose } from "lucide-react";
import { useWorkspace } from "@/store/workspace";
import { useUi } from "@/store/ui";
import { IconButton } from "@/components/ui/IconButton";
import { FileTree } from "@/components/explorer/FileTree";
import { createUntitledNote, revealInFinder } from "@/actions/files";
import { showContextMenu } from "@/components/ui/ContextMenu";
import { basename } from "@/lib/path";
import { toggleTheme, useResolvedTheme } from "@/hooks/useTheme";
import { chooseAndOpenFolder, closeWorkspace } from "@/actions/workspace";
import { useSettings } from "@/store/settings";
import { appWindow } from "@/lib/tauri/app";
import { ResizeHandle } from "./ResizeHandle";

export function Sidebar() {
  const root = useWorkspace((s) => s.root);
  const width = useUi((s) => s.sidebarWidth);
  const theme = useResolvedTheme();
  if (!root) return null;

  const workspaceMenu = (e: React.MouseEvent) => {
    const recents = useSettings.getState().recentWorkspaces.filter((r) => r !== root).slice(0, 6);
    showContextMenu(e, [
      { label: "Open Folder…", shortcut: "⌘O", onSelect: () => void chooseAndOpenFolder() },
      { label: "New Window", shortcut: "⌘⇧N", onSelect: () => void appWindow.newWindow() },
      ...(recents.length ? [{ type: "separator" as const }] : []),
      ...recents.map((r) => ({ label: basename(r), onSelect: () => void appWindow.openInWindow(r) })),
      { type: "separator" },
      { label: "Reveal in Finder", onSelect: () => revealInFinder(root) },
      { label: "Close Folder", onSelect: () => void closeWorkspace() },
    ]);
  };

  return (
    <aside className="relative flex h-full shrink-0 flex-col border-r border-line bg-sidebar" style={{ width }}>
      {/* Title bar area: traffic lights sit on the left. */}
      <div data-tauri-drag-region className="flex h-[var(--titlebar-h)] shrink-0 items-center justify-end gap-0.5 pl-[var(--traffic-w)] pr-2">
        <IconButton size="sm" title="Hide sidebar (⌘\)" onClick={() => useUi.getState().toggleSidebar()}>
          <PanelLeftClose className="h-[15px] w-[15px]" />
        </IconButton>
      </div>

      <div className="flex h-8 shrink-0 items-center gap-1 px-2">
        <button
          onClick={workspaceMenu}
          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-[12.5px] font-semibold text-fg hover:bg-hover"
          title={root}
        >
          <span className="truncate">{basename(root)}</span>
        </button>
        <IconButton size="sm" title="New note (⌘N)" onClick={() => void createUntitledNote(root)}>
          <FilePlus className="h-[15px] w-[15px]" />
        </IconButton>
        <IconButton size="sm" title="New folder" onClick={() => useWorkspace.getState().startCreate(root, "folder")}>
          <FolderPlus className="h-[15px] w-[15px]" />
        </IconButton>
        <IconButton size="sm" title="Collapse all" onClick={() => useWorkspace.getState().collapseAll()}>
          <ChevronsDownUp className="h-[15px] w-[15px]" />
        </IconButton>
      </div>

      <button
        onClick={() => useUi.getState().setSpotlight(true)}
        className="mx-2.5 mb-2 mt-1 flex h-7 shrink-0 items-center gap-2 rounded-md border border-line bg-bg/60 px-2 text-[12.5px] text-faint hover:text-muted"
      >
        <Search className="h-3.5 w-3.5" />
        <span className="flex-1 text-left">Search</span>
        <span className="text-[11px]">⌘K</span>
      </button>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <FileTree />
      </div>

      <div className="flex h-10 shrink-0 items-center gap-0.5 border-t border-line px-2">
        <IconButton size="sm" title="Settings (⌘,)" onClick={() => useUi.getState().openSettings()}>
          <Settings className="h-[15px] w-[15px]" />
        </IconButton>
        <IconButton size="sm" title="Toggle dark mode (⌘L)" onClick={toggleTheme}>
          {theme === "dark" ? <Sun className="h-[15px] w-[15px]" /> : <Moon className="h-[15px] w-[15px]" />}
        </IconButton>
      </div>
      <ResizeHandle />
    </aside>
  );
}
