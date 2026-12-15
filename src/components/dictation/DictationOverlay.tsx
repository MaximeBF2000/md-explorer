import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Square, X, Loader2 } from "lucide-react";
import { useDictation, stopDictation, cancelDictation } from "./dictationStore";
import { Waveform } from "./Waveform";

function useElapsed(startedAt: number, running: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [running]);
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Floating capsule shown while dictating: live waveform, live transcript, stop/cancel. */
export function DictationOverlay() {
  const status = useDictation((s) => s.status);
  const partial = useDictation((s) => s.partial);
  const startedAt = useDictation((s) => s.startedAt);
  const elapsed = useElapsed(startedAt, status === "recording");

  useEffect(() => {
    if (status === "idle") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        cancelDictation();
      } else if (e.key === "Enter" && status === "recording") {
        e.preventDefault();
        e.stopPropagation();
        void stopDictation();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [status]);

  const inline = useDictation((s) => s.inline);
  if (status === "idle" || inline) return null;
  const transcribing = status === "transcribing";

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-10 z-50 flex justify-center">
      <div className="animate-pop pointer-events-auto flex w-[min(560px,calc(100vw-48px))] flex-col overflow-hidden rounded-2xl bg-elevated shadow-pop">
        {partial && (
          <p className="selectable max-h-28 overflow-y-auto px-5 pt-4 text-[13.5px] leading-relaxed text-fg">{partial}</p>
        )}
        <div className="flex items-center gap-3 px-3 py-2">
          <button
            onClick={cancelDictation}
            title="Cancel (Esc)"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-hover hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex flex-1 items-center justify-center overflow-hidden">
            <Waveform width={380} height={44} live={status === "recording"} />
          </div>
          <span className="w-10 shrink-0 text-right font-mono text-[11.5px] tabular-nums text-muted">
            {transcribing ? "" : elapsed}
          </span>
          <button
            onClick={() => void stopDictation()}
            disabled={status !== "recording"}
            title="Stop and insert (↵)"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-500 text-white shadow-sm transition-transform hover:scale-105 disabled:bg-muted"
          >
            {transcribing || status === "starting" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Square className="h-3 w-3" fill="currentColor" />
            )}
          </button>
        </div>
        <div className="border-t border-line bg-inset/60 px-4 py-1 text-center text-[10.5px] text-faint">
          {transcribing ? "Transcribing locally with Parakeet…" : status === "starting" ? "Starting microphone…" : "Listening · ↵ insert · Esc cancel"}
        </div>
      </div>
    </div>,
    document.body,
  );
}
