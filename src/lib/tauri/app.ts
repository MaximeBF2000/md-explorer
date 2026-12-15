import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { openPath, openUrl, revealItemInDir } from "@tauri-apps/plugin-opener";

export interface WindowInit {
  root: string | null;
  file: string | null;
  restore: boolean;
}

declare global {
  interface Window {
    __MDX_INIT__?: WindowInit;
  }
}

export function windowInit(): WindowInit {
  return window.__MDX_INIT__ ?? { root: null, file: null, restore: false };
}

export const appWindow = {
  openInWindow: (path: string) => invoke<void>("open_in_window", { path }),
  newWindow: () => invoke<void>("new_window"),
  setWorkspace: (root: string | null) => invoke<void>("set_window_workspace", { root }),
  close: () => getCurrentWebviewWindow().close(),
};

/** Listens to an event sent to this window only. */
export function onWindowEvent<T>(event: string, handler: (payload: T) => void): Promise<UnlistenFn> {
  return getCurrentWebviewWindow().listen<T>(event, (e) => handler(e.payload));
}

export { listen };

export async function pickFolder(): Promise<string | null> {
  const picked = await openDialog({ directory: true, multiple: false, title: "Open Folder" });
  return typeof picked === "string" ? picked : null;
}

export async function pickFile(filters?: { name: string; extensions: string[] }[]): Promise<string | null> {
  const picked = await openDialog({ directory: false, multiple: false, filters });
  return typeof picked === "string" ? picked : null;
}

export const system = {
  reveal: (path: string) => revealItemInDir(path),
  openDefault: (path: string) => openPath(path),
  openUrl: (url: string) => openUrl(url),
};

export interface ShellStatus {
  cliPath: string | null;
  quickActionInstalled: boolean;
}

export const shellIntegration = {
  status: () => invoke<ShellStatus>("shell_integration_status"),
  installCli: () => invoke<{ path: string; onPath: boolean }>("install_cli"),
  installQuickAction: () => invoke<string>("install_quick_action"),
};
