import { useState } from "react";
import clsx from "clsx";
import { X, PanelLeftOpen } from "lucide-react";
import { useTabs } from "@/store/tabs";
import { useUi } from "@/store/ui";
import { FileIcon } from "@/components/explorer/FileIcon";
import { IconButton } from "@/components/ui/IconButton";
import { showContextMenu } from "@/components/ui/ContextMenu";
import { basename } from "@/lib/path";
import { closeTab } from "@/actions/tabs";
import { copyText, revealInFinder } from "@/actions/files";
import { useWorkspace } from "@/store/workspace";

const TAB_DRAG = "application/x-mdx-tab";

export function TabBar() {
  const tabs = useTabs((s) => s.tabs);
  const active = useTabs((s) => s.active);
  const dirty = useTabs((s) => s.dirty);
  const sidebarVisible = useUi((s) => s.sidebarVisible);
  const [dragOver, setDragOver] = useState<number | null>(null);

  return (
    <div data-tauri-drag-region className={clsx("flex h-[var(--titlebar-h)] shrink-0 items-end border-b border-line", !sidebarVisible && "pl-[var(--traffic-w)]")}>
      {!sidebarVisible && (
        <IconButton size="sm" className="mb-2.5 mr-1" title="Show sidebar (⌘\)" onClick={() => useUi.getState().toggleSidebar()}>
          <PanelLeftOpen className="h-[15px] w-[15px]" />
        </IconButton>
      )}
      <div data-tauri-drag-region className="flex h-full min-w-0 flex-1 items-end gap-0.5 overflow-x-auto px-2 [scrollbar-width:none]">
        {tabs.map((tab, index) => {
          const isActive = tab.path === active;
          const name = basename(tab.path);
          return (
            <div
              key={tab.path}
              draggable
              onDragStart={(e) => e.dataTransfer.setData(TAB_DRAG, String(index))}
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes(TAB_DRAG)) return;
                e.preventDefault();
                setDragOver(index);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => {
                const from = Number(e.dataTransfer.getData(TAB_DRAG));
                setDragOver(null);
                if (!Number.isNaN(from)) useTabs.getState().move(from, index);
              }}
              onMouseDown={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                  void closeTab(tab.path);
                }
              }}
              onClick={() => {
                useTabs.getState().activate(tab.path);
                useWorkspace.getState().select(tab.path);
              }}
              onDoubleClick={() => useTabs.getState().pin(tab.path)}
              onContextMenu={(e) =>
                showContextMenu(e, [
                  { label: "Close", shortcut: "⌘W", onSelect: () => void closeTab(tab.path) },
                  { label: "Close Others", onSelect: () => useTabs.getState().closeOthers(tab.path) },
                  { label: "Close All", onSelect: () => useTabs.getState().closeAll() },
                  { type: "separator" },
                  { label: "Reveal in Sidebar", onSelect: () => void useWorkspace.getState().revealPath(tab.path) },
                  { label: "Reveal in Finder", onSelect: () => revealInFinder(tab.path) },
                  { label: "Copy Path", onSelect: () => void copyText(tab.path, "Path copied") },
                ])
              }
              className={clsx(
                "group relative mb-[-1px] flex h-[34px] min-w-[110px] max-w-[220px] shrink-0 items-center gap-1.5 rounded-t-lg border border-b-0 pl-2.5 pr-1.5 text-[12.5px]",
                isActive ? "border-line bg-bg text-fg" : "border-transparent text-muted hover:bg-hover hover:text-fg",
                dragOver === index && "ring-1 ring-accent",
              )}
              title={tab.path}
            >
              <FileIcon path={tab.path} />
              <span className={clsx("flex-1 truncate", tab.preview && "italic")}>{name}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  void closeTab(tab.path);
                }}
                className={clsx(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted hover:bg-active hover:text-fg",
                  !dirty[tab.path] && !isActive && "opacity-0 group-hover:opacity-100",
                )}
              >
                {dirty[tab.path] ? (
                  <>
                    <span className="h-2 w-2 rounded-full bg-fg/60 group-hover:hidden" />
                    <X className="hidden h-3.5 w-3.5 group-hover:block" />
                  </>
                ) : (
                  <X className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
