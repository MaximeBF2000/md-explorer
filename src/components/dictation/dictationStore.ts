import { create } from "zustand";
import type { UnlistenFn } from "@tauri-apps/api/event";
import { dictation } from "@/lib/tauri/dictation";
import { onWindowEvent } from "@/lib/tauri/app";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";

type Status = "idle" | "starting" | "recording" | "transcribing";

/** Something that can receive dictated text (the rich editor or a code editor). */
export type DictationTarget = (text: string) => void;

interface DictationState {
  status: Status;
  /** Path of the document the text goes into. */
  path: string | null;
  partial: string;
  startedAt: number;
  /** Shown by the surface that started it (e.g. the AI prompt) instead of the overlay. */
  inline: boolean;
}

export const useDictation = create<DictationState>(() => ({
  status: "idle",
  path: null,
  partial: "",
  startedAt: 0,
  inline: false,
}));

/** Latest audio levels; read every animation frame by the waveform, so kept outside React state. */
export const audioLevels = { level: 0, bands: [] as number[] };

const targets = new Map<string, DictationTarget>();
let unlisteners: Promise<UnlistenFn>[] = [];

export function registerDictationTarget(path: string, target: DictationTarget) {
  targets.set(path, target);
  return () => {
    if (targets.get(path) === target) targets.delete(path);
  };
}

/**
 * While set (e.g. the AI prompt is open), ⌘D dictates into this target instead of the
 * active document.
 */
let focusedTarget: string | null = null;

export function setDictationFocus(key: string | null) {
  focusedTarget = key;
}

const modelPath = () => useSettings.getState().speechModelPath;

function stopListening() {
  for (const unlisten of unlisteners) void unlisten.then((fn) => fn());
  unlisteners = [];
  audioLevels.level = 0;
  audioLevels.bands = [];
}

export async function startDictation(path: string, options: { inline?: boolean } = {}) {
  if (useDictation.getState().status !== "idle") return;
  useDictation.setState({ status: "starting", path, partial: "", startedAt: Date.now(), inline: !!options.inline });
  unlisteners = [
    onWindowEvent<{ level: number; bands: number[] }>("dictation-level", (e) => {
      audioLevels.level = e.level;
      audioLevels.bands = e.bands;
    }),
    onWindowEvent<string>("dictation-partial", (text) => {
      if (useDictation.getState().status === "recording") useDictation.setState({ partial: text });
    }),
  ];
  try {
    await dictation.start(modelPath());
    useDictation.setState({ status: "recording", startedAt: Date.now() });
  } catch (e) {
    stopListening();
    useDictation.setState({ status: "idle", path: null });
    const message = String(e);
    useUi.getState().toast(message, "error");
    if (message.includes("No speech model")) useUi.getState().openSettings("dictation");
  }
}

/** Stops recording and inserts the transcript into the document it started in. */
export async function stopDictation() {
  const { status, path } = useDictation.getState();
  if (status !== "recording") return;
  useDictation.setState({ status: "transcribing" });
  stopListening();
  try {
    const text = (await dictation.stop(modelPath())).trim();
    if (text && path) {
      const target = targets.get(path);
      if (target) target(text);
      else {
        await navigator.clipboard.writeText(text);
        useUi.getState().toast("Transcript copied to the clipboard");
      }
    } else if (!text) {
      useUi.getState().toast("Nothing was heard.");
    }
  } catch (e) {
    useUi.getState().toast(String(e), "error");
  } finally {
    useDictation.setState({ status: "idle", path: null, partial: "" });
  }
}

export function cancelDictation() {
  if (useDictation.getState().status === "idle") return;
  stopListening();
  void dictation.cancel();
  useDictation.setState({ status: "idle", path: null, partial: "" });
}

export function toggleDictation(path: string | null) {
  const { status } = useDictation.getState();
  if (status === "recording") void stopDictation();
  else if (status === "idle" && focusedTarget) void startDictation(focusedTarget, { inline: true });
  else if (status === "idle" && path) void startDictation(path);
}
