import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useUi } from "@/store/ui";
import { useTabs } from "@/store/tabs";
import { findRegistry, type FindResult } from "@/store/find";

const EMPTY: FindResult = { count: 0, current: -1, fuzzy: false };

/** ⌘F: find in the current file, with a fuzzy fallback when there is no exact match. */
export function FindBar() {
  const open = useUi((s) => s.findOpen);
  const active = useTabs((s) => s.active);
  const pending = useUi((s) => s.pendingFind);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<FindResult>(EMPTY);
  const input = useRef<HTMLInputElement>(null);

  const run = useCallback((q: string) => {
    const controller = findRegistry.get(useTabs.getState().active);
    if (!controller) return false;
    setResult(q ? controller.search(q) : (controller.clear(), EMPTY));
    return true;
  }, []);

  useEffect(() => {
    if (open) {
      input.current?.focus();
      input.current?.select();
      if (query) run(query);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Switching tabs closes the bar and clears the old file's highlights.
  const previousActive = useRef(active);
  useEffect(() => {
    if (previousActive.current === active) return;
    findRegistry.get(previousActive.current)?.clear();
    previousActive.current = active;
    if (!useUi.getState().pendingFind) {
      useUi.getState().setFind(false);
      setResult(EMPTY);
    }
  }, [active]);

  // Opening a search result: show it highlighted once the file's viewer is ready.
  useEffect(() => {
    if (!pending || pending.path !== active) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries++;
      if (findRegistry.get(pending.path) || tries > 30) {
        window.clearInterval(timer);
        useUi.getState().setPendingFind(null);
        setQuery(pending.query);
        useUi.getState().setFind(true);
        window.setTimeout(() => run(pending.query), 60);
      }
    }, 80);
    return () => window.clearInterval(timer);
  }, [pending, active, run]);

  const close = () => {
    findRegistry.get(active)?.clear();
    useUi.getState().setFind(false);
    setResult(EMPTY);
  };

  if (!open) return null;
  const controller = () => findRegistry.get(active);

  return (
    <div className="animate-pop absolute right-5 top-3 z-30 flex items-center gap-1 rounded-lg bg-elevated py-1 pl-3 pr-1 shadow-pop">
      <input
        ref={input}
        value={query}
        spellCheck={false}
        placeholder="Find in file"
        onChange={(e) => {
          setQuery(e.target.value);
          run(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            const c = controller();
            if (c) setResult(e.shiftKey ? c.previous() : c.next());
          } else if (e.key === "Escape") {
            e.preventDefault();
            close();
          }
        }}
        className="h-7 w-[220px] bg-transparent text-[13px] text-fg outline-none placeholder:text-faint"
      />
      <span className={clsx("min-w-[64px] text-right text-[11.5px] tabular-nums", query && result.count === 0 ? "text-danger" : "text-faint")}>
        {query ? (result.count ? `${result.current + 1} of ${result.count}` : "No results") : ""}
      </span>
      {result.fuzzy && result.count > 0 && <span className="rounded bg-accent-soft px-1.5 text-[10.5px] font-medium text-accent">fuzzy</span>}
      <div className="mx-1 h-4 w-px bg-line" />
      <button className="flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-hover" onClick={() => setResult(controller()?.previous() ?? EMPTY)} title="Previous (⇧↵)">
        <ChevronUp className="h-4 w-4" />
      </button>
      <button className="flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-hover" onClick={() => setResult(controller()?.next() ?? EMPTY)} title="Next (↵)">
        <ChevronDown className="h-4 w-4" />
      </button>
      <button className="flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-hover" onClick={close} title="Close (Esc)">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
