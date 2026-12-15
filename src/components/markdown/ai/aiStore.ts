import { create } from "zustand";
import type { Editor } from "@tiptap/core";
import { ai, resolveModel, type ChatMessage } from "@/lib/tauri/ai";
import { useSettings } from "@/store/settings";
import { unwrapFence } from "@/lib/markdown/render";
import { editMessages, refineMessages, writeMessages } from "./prompts";
import { aiHighlightKey } from "../extensions/aiHighlight";

function markTarget(editor: Editor | null, range: { from: number; to: number } | null) {
  if (!editor || editor.isDestroyed) return;
  editor.view.dispatch(editor.state.tr.setMeta(aiHighlightKey, range).setMeta("addToHistory", false));
}

export type AiMode = "edit" | "write";
type Status = "prompt" | "streaming" | "done" | "error";

interface AiState {
  editor: Editor | null;
  mode: AiMode;
  /** The selection being edited, or the cursor position for writing. */
  range: { from: number; to: number };
  status: Status;
  output: string;
  error: string | null;
  lastMessages: ChatMessage[];
  model: string | null;
  cancel: (() => void) | null;

  run: (instruction: string) => Promise<void>;
  refine: (followUp: string) => Promise<void>;
  /** Asks again from the original request, dropping any refinements. */
  retry: () => Promise<void>;
  stop: () => void;
  accept: (placement?: "replace" | "below") => void;
  close: () => void;
}

let cachedModel: { preferred: string; resolved: string } | null = null;

async function currentModel(): Promise<string> {
  const { ollamaUrl, aiModel } = useSettings.getState();
  if (cachedModel?.preferred === aiModel) return cachedModel.resolved;
  const installed = await ai.listModels(ollamaUrl);
  const resolved = resolveModel(aiModel, installed);
  if (!resolved) throw new Error(`The model “${aiModel}” is not installed in Ollama. Run: ollama pull ${aiModel}`);
  cachedModel = { preferred: aiModel, resolved };
  return resolved;
}

export const useAi = create<AiState>((set, get) => ({
  editor: null,
  mode: "write",
  range: { from: 0, to: 0 },
  status: "prompt",
  output: "",
  error: null,
  lastMessages: [],
  model: null,
  cancel: null,

  async run(instruction) {
    const { editor, mode, range } = get();
    if (!editor || !instruction.trim()) return;
    const doc = editor.state.doc;
    let messages: ChatMessage[];
    if (mode === "edit") {
      const selection = doc.textBetween(range.from, range.to, "\n\n");
      messages = editMessages(instruction, selection, editor.getMarkdown());
    } else {
      const before = doc.textBetween(0, range.from, "\n\n");
      const after = doc.textBetween(range.to, doc.content.size, "\n\n");
      messages = writeMessages(instruction, before, after);
    }
    await stream(messages, set, get);
  },

  async refine(followUp) {
    const { lastMessages, output } = get();
    if (!followUp.trim() || lastMessages.length === 0) return;
    await stream(refineMessages(lastMessages, output, followUp), set, get);
  },

  async retry() {
    const original = get().lastMessages.slice(0, 2);
    if (original.length === 2) await stream(original, set, get);
  },

  stop() {
    get().cancel?.();
    set({ cancel: null, status: get().output ? "done" : "prompt" });
  },

  accept(placement = "replace") {
    const { editor, range, output, mode } = get();
    if (!editor || !output.trim()) return;
    markTarget(editor, null);
    const markdown = unwrapFence(output.trim());
    const chain = editor.chain().focus();
    if (mode === "edit" && placement === "below") {
      const $to = editor.state.doc.resolve(range.to);
      chain.insertContentAt($to.after(1), markdown, { contentType: "markdown" });
    } else {
      chain.insertContentAt({ from: range.from, to: range.to }, markdown, { contentType: "markdown" });
    }
    chain.run();
    get().close();
  },

  close() {
    get().cancel?.();
    markTarget(get().editor, null);
    set({ editor: null, status: "prompt", output: "", error: null, cancel: null, lastMessages: [] });
  },
}));

async function stream(
  messages: ChatMessage[],
  set: (partial: Partial<AiState>) => void,
  get: () => AiState,
) {
  get().cancel?.();
  set({ status: "streaming", output: "", error: null, lastMessages: messages });
  try {
    const model = await currentModel();
    set({ model });
    const cancel = ai.chat(useSettings.getState().ollamaUrl, model, messages, {
      onDelta: (text) => set({ output: get().output + text }),
      onDone: () => set({ status: "done", cancel: null }),
      onError: (message) => set({ status: "error", error: message, cancel: null }),
    });
    set({ cancel });
  } catch (e) {
    cachedModel = null;
    set({ status: "error", error: e instanceof Error ? e.message : String(e) });
  }
}

/** Opens the AI panel on the current selection ("edit") or at the cursor ("write"). */
export function openAiPanel(editor: Editor, mode: AiMode, instruction?: string) {
  const { from, to } = editor.state.selection;
  const effectiveMode = mode === "edit" && from === to ? "write" : mode;
  useAi.getState().cancel?.();
  if (effectiveMode === "edit") markTarget(editor, { from, to });
  useAi.setState({
    editor,
    mode: effectiveMode,
    range: { from, to },
    status: "prompt",
    output: "",
    error: null,
    lastMessages: [],
    cancel: null,
  });
  if (instruction) void useAi.getState().run(instruction);
}
