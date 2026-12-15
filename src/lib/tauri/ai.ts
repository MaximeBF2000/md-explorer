import { Channel, invoke } from "@tauri-apps/api/core";
import { uid } from "../format";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

type AiEvent = { type: "delta"; text: string } | { type: "done" } | { type: "error"; message: string };

export interface StreamHandlers {
  onDelta: (text: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

export const ai = {
  listModels: (baseUrl: string) => invoke<string[]>("ai_list_models", { baseUrl }),

  /** Starts a streaming chat; returns a function that cancels it. */
  chat(baseUrl: string, model: string, messages: ChatMessage[], handlers: StreamHandlers): () => void {
    const requestId = uid("ai");
    const channel = new Channel<AiEvent>();
    let finished = false;
    channel.onmessage = (event) => {
      if (finished) return;
      if (event.type === "delta") handlers.onDelta(event.text);
      else if (event.type === "done") {
        finished = true;
        handlers.onDone();
      } else {
        finished = true;
        handlers.onError(event.message);
      }
    };
    invoke("ai_chat", { baseUrl, model, messages, requestId, onEvent: channel }).catch((e) => {
      if (!finished) {
        finished = true;
        handlers.onError(String(e));
      }
    });
    return () => {
      finished = true;
      void invoke("ai_cancel", { requestId });
    };
  },
};

/** Picks the configured model, or the closest installed match (e.g. "qwen4:35b" → "qwen4:35b-a3b-nvfp4"). */
export function resolveModel(preferred: string, installed: string[]): string | null {
  if (installed.includes(preferred)) return preferred;
  const withLatest = `${preferred}:latest`;
  if (installed.includes(withLatest)) return withLatest;
  const prefixed = installed.find((m) => m.startsWith(preferred));
  if (prefixed) return prefixed;
  const family = preferred.split(":")[0];
  return installed.find((m) => m.startsWith(family)) ?? null;
}
