import { useEffect } from "react";
import { onWindowEvent } from "@/lib/tauri/app";
import { runCommand } from "@/lib/commands";
import { fsEvents } from "@/lib/fsEvents";
import { useWorkspace } from "@/store/workspace";
import { useTabs } from "@/store/tabs";
import { fs } from "@/lib/tauri/fs";
import { openFile } from "@/actions/files";
import { openWorkspace } from "@/actions/workspace";
import { dirname, isInside } from "@/lib/path";

/** Wires events from the Rust side: menu choices, file changes and "open this file". */
export function useWindowEvents() {
  useEffect(() => {
    const unlisteners = [
      onWindowEvent<string>("menu", (id) => runCommand(id)),

      onWindowEvent<{ paths: string[]; overflow: boolean }>("fs-change", async ({ paths, overflow }) => {
        await useWorkspace.getState().refreshForChanges(paths, overflow);
        fsEvents.emit(paths);
        // Close tabs whose files were deleted outside the app.
        const open = useTabs.getState().tabs.map((t) => t.path);
        const affected = open.filter((p) => paths.some((c) => isInside(c, p)));
        if (affected.length) {
          const exists = await Promise.all(affected.map((p) => fs.exists(p)));
          const gone = affected.filter((_, i) => !exists[i]);
          if (gone.length) useTabs.getState().removePaths(gone);
        }
      }),

      onWindowEvent<string>("open-file", async (path) => {
        const root = useWorkspace.getState().root;
        if (root && isInside(root, path)) {
          openFile(path);
          void useWorkspace.getState().revealPath(path);
        } else {
          await openWorkspace(dirname(path), path);
        }
      }),
    ];
    return () => {
      for (const unlisten of unlisteners) void unlisten.then((fn) => fn());
    };
  }, []);
}
