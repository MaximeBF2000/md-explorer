import { useCallback, useEffect, useRef, useState } from "react";
import { fs } from "@/lib/tauri/fs";
import { fsEvents, ownWriteLog } from "@/lib/fsEvents";
import { documentRegistry } from "@/lib/documents";
import { useTabs } from "@/store/tabs";
import { useUi } from "@/store/ui";

const AUTOSAVE_DELAY = 600;

export interface DocumentState {
  status: "loading" | "ready" | "error";
  /** The text as last loaded from disk. */
  text: string;
  /** Bumped whenever `text` is replaced from disk, so editors know to reset. */
  version: number;
  error?: string;
}

/**
 * Loads a text file, autosaves edits and follows changes made outside the app.
 * Editors call `markDirty(getText)`; the text is only computed when saving.
 */
export function useDocument(path: string) {
  const [state, setState] = useState<DocumentState>({ status: "loading", text: "", version: 0 });
  const lastSaved = useRef<string>("");
  const getText = useRef<(() => string) | null>(null);
  const timer = useRef<number | null>(null);

  const load = useCallback(
    async (isReload: boolean) => {
      try {
        const text = await fs.readText(path);
        if (isReload && (text === lastSaved.current || ownWriteLog.isOwn(path, text))) return;
        if (isReload && getText.current) {
          useUi.getState().toast("This file changed on disk while you were editing it. Your version is kept.");
          return;
        }
        lastSaved.current = text;
        setState((s) => ({ status: "ready", text, version: s.version + 1 }));
      } catch (e) {
        if (!isReload) setState((s) => ({ ...s, status: "error", error: String(e) }));
      }
    },
    [path],
  );

  const flush = useCallback(async () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    const pending = getText.current;
    if (!pending) return;
    getText.current = null;
    const text = pending();
    if (text === lastSaved.current) {
      useTabs.getState().setDirty(path, false);
      return;
    }
    try {
      ownWriteLog.record(path, text);
      await fs.writeText(path, text);
      lastSaved.current = text;
      if (!getText.current) useTabs.getState().setDirty(path, false);
    } catch (e) {
      getText.current = pending;
      useUi.getState().toast(`Could not save: ${String(e)}`, "error");
    }
  }, [path]);

  const markDirty = useCallback(
    (getter: () => string) => {
      getText.current = getter;
      useTabs.getState().setDirty(path, true);
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), AUTOSAVE_DELAY);
    },
    [flush, path],
  );

  useEffect(() => {
    void load(false);
    const unsubscribe = fsEvents.subscribe((changed) => {
      if (changed === path) void load(true);
    });
    const unregister = documentRegistry.register(path, flush);
    return () => {
      unsubscribe();
      unregister();
      void flush();
    };
  }, [path, load, flush]);

  return { ...state, markDirty, flush };
}
