import { useEffect, useState } from "react";
import { useSettings } from "@/store/settings";
import { applyUiZoom, watchFullscreen } from "@/lib/tauri/display";

const media = () => window.matchMedia("(prefers-color-scheme: dark)");

/** The theme actually shown, after resolving "system". */
export function useResolvedTheme(): "light" | "dark" {
  const preference = useSettings((s) => s.theme);
  const [systemDark, setSystemDark] = useState(() => media().matches);
  useEffect(() => {
    const query = media();
    const onChange = () => setSystemDark(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  if (preference === "system") return systemDark ? "dark" : "light";
  return preference;
}

/** Applies the theme class, interface zoom and text size to the document. */
export function useApplyTheme() {
  const theme = useResolvedTheme();
  const preference = useSettings((s) => s.theme);
  const fontScale = useSettings((s) => s.fontScale);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("mdx.theme", preference);
  }, [theme, preference]);
  useEffect(() => {
    document.documentElement.style.setProperty("--font-scale", String(fontScale));
  }, [fontScale]);
  const uiScale = useSettings((s) => s.uiScale);
  useEffect(() => applyUiZoom(uiScale), [uiScale]);
  useEffect(() => watchFullscreen(), []);
}

export function toggleTheme() {
  const dark = document.documentElement.classList.contains("dark");
  useSettings.getState().update({ theme: dark ? "light" : "dark" });
}
