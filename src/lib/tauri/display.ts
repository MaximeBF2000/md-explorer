import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";

declare global {
  interface Window {
    /** Set when the in-browser mock backend stands in for Tauri (development only). */
    __MDX_MOCK__?: boolean;
  }
}

/**
 * Scales the whole interface. Native page zoom keeps layout, hit-testing and text selection
 * exact, unlike CSS `zoom`. `--ui-zoom` lets the title bar keep lining up with the
 * (unscaled) traffic lights.
 */
export function applyUiZoom(scale: number) {
  // In the browser preview there is no native zoom (CSS zoom would skew fixed positions).
  if (window.__MDX_MOCK__) return;
  document.documentElement.style.setProperty("--ui-zoom", String(scale));
  getCurrentWebview()
    .setZoom(scale)
    .catch((error) => console.warn("Could not set the interface zoom", error));
}

/** Marks `<html data-fullscreen>` while the window is in native full screen. */
export function watchFullscreen(): () => void {
  if (window.__MDX_MOCK__) return () => {};
  const win = getCurrentWindow();
  const sync = () =>
    win
      .isFullscreen()
      .then((full) => document.documentElement.toggleAttribute("data-fullscreen", full))
      .catch(() => {});
  void sync();
  const unlisten = win.onResized(() => void sync());
  return () => void unlisten.then((stop) => stop());
}
