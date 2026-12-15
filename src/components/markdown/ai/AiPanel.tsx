import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { autoUpdate, computePosition, flip, offset, shift } from "@floating-ui/dom";
import { Sparkles, ArrowUp, Square, Check, RotateCcw, X, CornerDownLeft, ListPlus, Mic } from "lucide-react";
import { useAi } from "./aiStore";
import { EDIT_ACTIONS, WRITE_ACTIONS } from "./prompts";
import { renderMarkdown, unwrapFence } from "@/lib/markdown/render";
import { fuzzyFilter } from "@/lib/fuzzy";
import { Waveform } from "@/components/dictation/Waveform";
import {
  registerDictationTarget,
  setDictationFocus,
  startDictation,
  stopDictation,
  useDictation,
} from "@/components/dictation/dictationStore";

/** Dictation target key for the AI prompt. */
const PROMPT_TARGET = "ai:prompt";

/** The text column of the editor: its box without the side gutters it extends into. */
function contentBox(dom: HTMLElement) {
  const rect = dom.getBoundingClientRect();
  const style = getComputedStyle(dom);
  const left = rect.left + parseFloat(style.paddingLeft);
  const width = rect.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  return { left, width };
}

/** The floating AI panel: prompt, quick actions, streamed suggestion, accept or discard. */
export function AiPanel() {
  const editor = useAi((s) => s.editor);
  const mode = useAi((s) => s.mode);
  const range = useAi((s) => s.range);
  const status = useAi((s) => s.status);
  const output = useAi((s) => s.output);
  const error = useAi((s) => s.error);
  const model = useAi((s) => s.model);
  const { run, refine, retry, stop, accept, close } = useAi.getState();

  const [prompt, setPrompt] = useState("");
  const [highlight, setHighlight] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // Dictation into the prompt: ⌘D or the mic button while the panel is open.
  const dictating = useDictation((s) => s.path === PROMPT_TARGET && s.status !== "idle");
  const recording = useDictation((s) => s.path === PROMPT_TARGET && s.status === "recording");
  const partial = useDictation((s) => (s.path === PROMPT_TARGET ? s.partial : ""));
  // Back to typing once dictation ends (stopped, cancelled or failed).
  useEffect(() => {
    if (!dictating) requestAnimationFrame(() => input.current?.focus());
  }, [dictating]);

  useEffect(() => {
    if (!editor) return;
    setDictationFocus(PROMPT_TARGET);
    const unregister = registerDictationTarget(PROMPT_TARGET, (text) => {
      setPrompt((current) => (current.trim() ? `${current.trimEnd()} ${text}` : text));
      requestAnimationFrame(() => input.current?.focus());
    });
    return () => {
      setDictationFocus(null);
      unregister();
    };
  }, [editor]);

  useEffect(() => {
    setPrompt("");
    setHighlight(0);
    requestAnimationFrame(() => input.current?.focus());
  }, [editor, mode, range.from]);

  useEffect(() => {
    if (status === "done" || status === "error") {
      setPrompt("");
      requestAnimationFrame(() => input.current?.focus());
    }
  }, [status]);

  // Anchor below the selection, following scroll.
  useLayoutEffect(() => {
    if (!editor || !panel.current) return;
    const view = editor.view;
    const reference = {
      getBoundingClientRect: () => {
        const start = view.coordsAtPos(Math.min(range.from, view.state.doc.content.size));
        const end = view.coordsAtPos(Math.min(range.to, view.state.doc.content.size));
        const column = contentBox(view.dom);
        return new DOMRect(column.left, start.top, column.width, end.bottom - start.top);
      },
      contextElement: view.dom,
    };
    const element = panel.current;
    return autoUpdate(reference, element, () => {
      // Same left edge and width as the text column.
      element.style.width = `${Math.max(360, contentBox(view.dom).width)}px`;
      void computePosition(reference, element, {
        placement: "bottom-start",
        strategy: "fixed",
        middleware: [offset(8), flip({ padding: 12 }), shift({ padding: 12 })],
      }).then(({ x, y }) => Object.assign(element.style, { left: `${x}px`, top: `${y}px` }));
    });
  }, [editor, range.from, range.to]);

  const suggestions = useMemo(() => {
    const actions = mode === "edit" ? EDIT_ACTIONS : WRITE_ACTIONS;
    return fuzzyFilter(prompt, actions, (a) => a.label);
  }, [mode, prompt]);

  const html = useMemo(() => (output ? renderMarkdown(unwrapFence(output)) : ""), [output]);

  if (!editor) return null;
  const hasOutput = status === "done" && output.trim().length > 0;
  const showActions = status === "prompt" && suggestions.length > 0;

  const submit = () => {
    if (status === "streaming") return;
    if (hasOutput || status === "error") {
      if (prompt.trim()) void refine(prompt);
      else if (hasOutput) accept();
      return;
    }
    if (prompt.trim()) void run(prompt);
    else if (suggestions[highlight]) void run(suggestions[highlight].prompt);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      if (status === "streaming") stop();
      else {
        close();
        editor.commands.focus();
      }
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && hasOutput) {
      e.preventDefault();
      accept();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (showActions && !prompt.trim() && suggestions[highlight]) void run(suggestions[highlight].prompt);
      else if (showActions && prompt.trim() && highlight > 0) void run(suggestions[highlight].prompt);
      else submit();
    } else if (showActions && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const n = suggestions.length;
      setHighlight((h) => (e.key === "ArrowDown" ? (h + 1) % n : (h - 1 + n) % n));
    }
  };

  return createPortal(
    <div ref={panel} className="fixed z-40 max-w-[calc(100vw-24px)]" style={{ left: -9999, top: -9999 }}>
      <div className="animate-pop overflow-hidden rounded-xl bg-elevated shadow-pop">
        {(status === "streaming" || hasOutput) && (
          <div className="ai-output markdown-preview selectable max-h-[46vh] overflow-y-auto border-b border-line px-4 py-3">
            <div dangerouslySetInnerHTML={{ __html: html }} />
            {status === "streaming" && <span className="ai-caret" />}
          </div>
        )}
        {status === "error" && <div className="border-b border-line px-4 py-3 text-[12.5px] text-danger">{error}</div>}
        <div className="flex items-center gap-2 px-3 py-2">
          <Sparkles className={clsx("h-4 w-4 shrink-0 text-violet-500", status === "streaming" && "animate-pulse")} />
          <input
            ref={input}
            value={dictating && partial ? `${prompt ? `${prompt} ` : ""}${partial}` : prompt}
            readOnly={dictating}
            onChange={(e) => {
              setPrompt(e.target.value);
              setHighlight(0);
            }}
            onKeyDown={onKeyDown}
            disabled={status === "streaming"}
            placeholder={
              dictating
                ? "Listening…"
                : status === "streaming"
                  ? "Writing…"
                  : hasOutput
                    ? "Tell AI what to change, or press ↵ to accept"
                    : mode === "edit"
                      ? "Ask AI to edit the selection…"
                      : "Ask AI to write anything…"
            }
            className="h-8 min-w-0 flex-1 bg-transparent text-[13.5px] text-fg outline-none placeholder:text-faint"
          />
          {dictating && (
            <div className="flex shrink-0 items-center" title="Listening">
              <Waveform width={72} height={22} live={recording} barWidth={2} barGap={2.5} color="#8b5cf6" />
            </div>
          )}
          {status !== "streaming" && (
            <button
              onClick={() =>
                recording ? void stopDictation() : !dictating && void startDictation(PROMPT_TARGET, { inline: true })
              }
              className={clsx(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                dictating ? "bg-red-500 text-white" : "text-muted hover:bg-hover hover:text-fg",
              )}
              title={recording ? "Stop dictation (↵)" : "Dictate (⌘D)"}
            >
              {recording ? <Square className="h-3 w-3" fill="currentColor" /> : <Mic className="h-4 w-4" />}
            </button>
          )}
          {status === "streaming" ? (
            <button
              onClick={stop}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-fg text-bg"
              title="Stop (Esc)"
            >
              <Square className="h-3 w-3" fill="currentColor" />
            </button>
          ) : (
            <button
              onClick={submit}
              disabled={!prompt.trim() && !hasOutput && !showActions}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-500 text-white disabled:opacity-30"
              title="Send (↵)"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </div>
        {hasOutput && (
          <div className="flex items-center gap-1 border-t border-line px-2 py-1.5">
            <PanelButton onClick={() => accept("replace")} icon={<Check />} primary>
              {mode === "edit" ? "Replace selection" : "Insert"}
              <span className="ml-1 text-[11px] opacity-70">⌘↵</span>
            </PanelButton>
            {mode === "edit" && (
              <PanelButton onClick={() => accept("below")} icon={<ListPlus />}>
                Insert below
              </PanelButton>
            )}
            <PanelButton onClick={() => void retry()} icon={<RotateCcw />}>
              Try again
            </PanelButton>
            <div className="flex-1" />
            <PanelButton onClick={close} icon={<X />}>
              Discard
            </PanelButton>
          </div>
        )}
        {showActions && (
          <div className="border-t border-line p-1">
            {suggestions.map((action, i) => (
              <button
                key={action.label}
                onMouseEnter={() => setHighlight(i)}
                onClick={() => void run(action.prompt)}
                className={clsx(
                  "flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-left text-[13px] text-fg",
                  i === highlight && "bg-hover",
                )}
              >
                <span className="flex-1">{action.label}</span>
                {i === highlight && <CornerDownLeft className="h-3.5 w-3.5 text-faint" />}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between border-t border-line bg-inset/60 px-3 py-1 text-[10.5px] text-faint">
          <span>{model ? `Ollama · ${model}` : "Ollama · local"}</span>
          <span>Esc to {status === "streaming" ? "stop" : "close"}</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function PanelButton({
  children,
  icon,
  onClick,
  primary,
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        "flex h-7 items-center gap-1.5 rounded-md px-2 text-[12.5px] [&>svg]:h-3.5 [&>svg]:w-3.5",
        primary ? "text-violet-600 hover:bg-violet-500/10 dark:text-violet-400" : "text-muted hover:bg-hover hover:text-fg",
      )}
    >
      {icon}
      {children}
    </button>
  );
}
