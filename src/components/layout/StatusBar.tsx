import { useEffect, useState } from "react";
import clsx from "clsx";
import { Mic, Sparkles, ChevronRight } from "lucide-react";
import { useTabs } from "@/store/tabs";
import { useWorkspace } from "@/store/workspace";
import { useViewModes } from "@/store/viewModes";
import { useSettings } from "@/store/settings";
import { fileKind, languageLabel } from "@/lib/fileKinds";
import { relative } from "@/lib/path";
import { toggleDictation, useDictation } from "@/components/dictation/dictationStore";
import { openAiPanel } from "@/components/markdown/ai/aiStore";
import { editorRegistry } from "@/components/markdown/editorRegistry";
import { countWords } from "@/lib/format";

export function StatusBar() {
  const active = useTabs((s) => s.active);
  const dirty = useTabs((s) => (active ? !!s.dirty[active] : false));
  const root = useWorkspace((s) => s.root);
  const defaultMode = useSettings((s) => s.defaultMarkdownMode);
  const mode = useViewModes((s) => (active ? s.modes[active] : undefined)) ?? (active && fileKind(active) === "csv" ? "rich" : defaultMode);
  const dictating = useDictation((s) => s.status !== "idle");
  const words = useActiveWordCount(active);

  if (!active) return <div className="h-7 shrink-0 border-t border-line" />;
  const kind = fileKind(active);
  const parts = root ? relative(root, active).split("/") : [active];
  const hasModes = kind === "markdown" || kind === "csv";

  return (
    <div className="flex h-7 shrink-0 items-center gap-3 border-t border-line px-3 text-[11.5px] text-muted">
      <div className="flex min-w-0 flex-1 items-center gap-0.5">
        {parts.map((part, i) => (
          <span key={i} className="flex min-w-0 items-center gap-0.5">
            {i > 0 && <ChevronRight className="h-3 w-3 shrink-0 text-faint" />}
            <span className={clsx("truncate", i === parts.length - 1 && "text-fg/80")}>{part}</span>
          </span>
        ))}
        <span className="ml-2 text-faint">{dirty ? "Edited" : ""}</span>
      </div>
      {kind === "markdown" && words !== null && <span className="tabular-nums">{words.toLocaleString()} words</span>}
      {kind === "code" && <span>{languageLabel(active)}</span>}
      {kind === "markdown" && (
        <>
          <button
            onClick={() => {
              const editor = editorRegistry.get(active);
              if (editor) openAiPanel(editor, "edit");
            }}
            className="flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-hover hover:text-fg"
            title="Ask AI"
          >
            <Sparkles className="h-3.5 w-3.5 text-violet-500" /> AI
          </button>
          <button
            onClick={() => toggleDictation(active)}
            className={clsx("flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-hover hover:text-fg", dictating && "text-red-500")}
            title="Dictate (⌘D)"
          >
            <Mic className="h-3.5 w-3.5" /> Dictate
            <kbd className="ml-0.5 font-sans text-[10.5px] text-faint">⌘D</kbd>
          </button>
        </>
      )}
      {hasModes && (
        <div className="flex rounded-md bg-inset p-0.5">
          {(["rich", "raw"] as const).map((m) => (
            <button
              key={m}
              onClick={() => useViewModes.getState().set(active, m)}
              className={clsx("h-[18px] rounded px-2 text-[11px]", mode === m ? "bg-elevated text-fg shadow-sm" : "text-muted hover:text-fg")}
              title="⌘E"
            >
              {m === "rich" ? (kind === "csv" ? "Table" : "Preview") : "Raw"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Word count of the active note, refreshed while typing. */
function useActiveWordCount(active: string | null): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!active || fileKind(active) !== "markdown") {
      setCount(null);
      return;
    }
    const measure = () => {
      const view = document.querySelector<HTMLElement>(`[data-tab-path="${CSS.escape(active)}"] .md-content, [data-tab-path="${CSS.escape(active)}"] .cm-content`);
      setCount(view ? countWords(view.innerText) : null);
    };
    measure();
    const timer = window.setInterval(measure, 1500);
    return () => window.clearInterval(timer);
  }, [active]);
  return count;
}
