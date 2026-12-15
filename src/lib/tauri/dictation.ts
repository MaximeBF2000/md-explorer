import { Channel, invoke } from "@tauri-apps/api/core";

export interface DictationStatus {
  modelPath: string | null;
  recording: boolean;
}

export interface DownloadProgress {
  downloaded: number;
  total: number | null;
}

const arg = (modelPath: string) => ({ modelPath: modelPath || null });

export const dictation = {
  status: (modelPath: string) => invoke<DictationStatus>("dictation_status", arg(modelPath)),
  preload: (modelPath: string) => invoke<void>("dictation_preload", arg(modelPath)),
  start: (modelPath: string) => invoke<void>("dictation_start", arg(modelPath)),
  stop: (modelPath: string) => invoke<string>("dictation_stop", arg(modelPath)),
  cancel: () => invoke<void>("dictation_cancel"),
  downloadModel(onProgress: (p: DownloadProgress) => void) {
    const channel = new Channel<DownloadProgress>();
    channel.onmessage = onProgress;
    return invoke<string>("dictation_download_model", { onProgress: channel });
  },
};
