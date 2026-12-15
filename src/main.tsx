import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import "./styles/index.css";
import { applyUiZoom } from "./lib/tauri/display";
import { useSettings } from "./store/settings";

// In a plain browser during development, fake the native side.
if (import.meta.env.DEV && !("__TAURI_INTERNALS__" in window && (window as any).__TAURI_INTERNALS__?.invoke)) {
  const { installMockBackend } = await import("./dev/mockBackend");
  installMockBackend();
  window.__MDX_MOCK__ = true;
}

// Scale the interface before the first paint so it doesn't jump.
applyUiZoom(useSettings.getState().uiScale);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
