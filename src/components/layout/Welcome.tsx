import { FolderOpen, Clock, X, Terminal } from "lucide-react";
import { useSettings } from "@/store/settings";
import { chooseAndOpenFolder, openWorkspace } from "@/actions/workspace";
import { Kbd } from "@/components/ui/Kbd";
import { basename, dirname } from "@/lib/path";
import { useUi } from "@/store/ui";

/** Shown when the window has no folder yet. */
export function Welcome() {
  const recents = useSettings((s) => s.recentWorkspaces);
  const remove = useSettings((s) => s.removeRecentWorkspace);
  const home = recents[0] ? dirname(recents[0]) : "";

  return (
    <div className="flex h-full flex-col">
      <div data-tauri-drag-region className="h-[var(--titlebar-h)] shrink-0" />
      <div className="flex flex-1 items-center justify-center overflow-y-auto pb-16">
        <div className="w-[420px]">
          <div className="mb-8">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-fg text-bg">
              <span className="text-[19px] font-bold tracking-tight">M↓</span>
            </div>
            <h1 className="text-[22px] font-semibold tracking-tight">MDExplorer</h1>
            <p className="mt-1 text-[13px] text-muted">Your folders, your notes, your second brain.</p>
          </div>

          <button
            onClick={() => void chooseAndOpenFolder()}
            className="flex w-full items-center gap-3 rounded-xl border border-line bg-elevated px-4 py-3 text-left shadow-sm transition-colors hover:bg-hover"
          >
            <FolderOpen className="h-5 w-5 text-accent" />
            <span className="flex-1 text-[13.5px] font-medium">Open Folder…</span>
            <Kbd>⌘O</Kbd>
          </button>

          {recents.length > 0 && (
            <div className="mt-8">
              <div className="mb-2 flex items-center gap-1.5 px-1 text-[11.5px] font-medium text-faint">
                <Clock className="h-3.5 w-3.5" /> Recent
              </div>
              <div className="flex flex-col">
                {recents.slice(0, 8).map((root) => (
                  <div key={root} className="group flex items-center rounded-lg hover:bg-hover">
                    <button onClick={() => void openWorkspace(root)} className="flex min-w-0 flex-1 items-baseline gap-2 px-3 py-2 text-left">
                      <span className="shrink-0 text-[13px] text-fg">{basename(root)}</span>
                      <span className="truncate text-[11.5px] text-faint">{root.replace(home, "…")}</span>
                    </button>
                    <button onClick={() => remove(root)} className="mr-2 hidden h-5 w-5 items-center justify-center rounded text-faint hover:text-fg group-hover:flex">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            onClick={() => useUi.getState().openSettings("integration")}
            className="mt-8 flex items-center gap-2 px-1 text-[12px] text-faint hover:text-muted"
          >
            <Terminal className="h-3.5 w-3.5" /> Open folders from the terminal with <code className="font-mono">mdeditor .</code>
          </button>
        </div>
      </div>
    </div>
  );
}
