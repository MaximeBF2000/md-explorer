import { appWindow, pickFolder } from "@/lib/tauri/app";
import { fs } from "@/lib/tauri/fs";
import { useWorkspace } from "@/store/workspace";
import { useTabs, type Tab } from "@/store/tabs";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import { isInside } from "@/lib/path";

const sessionKey = (root: string) => `mdx.session:${root}`;

interface Session {
  tabs: Tab[];
  active: string | null;
}

/** Saves open tabs per workspace so they come back next time. */
export function saveSession() {
  const root = useWorkspace.getState().root;
  if (!root) return;
  const { tabs, active } = useTabs.getState();
  const session: Session = { tabs: tabs.map((t) => ({ path: t.path, preview: false })), active };
  localStorage.setItem(sessionKey(root), JSON.stringify(session));
}

async function restoreSession(root: string): Promise<Session> {
  try {
    const session: Session = JSON.parse(localStorage.getItem(sessionKey(root)) ?? "null") ?? { tabs: [], active: null };
    const checks = await Promise.all(session.tabs.map((t) => fs.exists(t.path)));
    const tabs = session.tabs.filter((t, i) => checks[i] && isInside(root, t.path));
    const active = tabs.some((t) => t.path === session.active) ? session.active : tabs[0]?.path ?? null;
    return { tabs, active };
  } catch {
    return { tabs: [], active: null };
  }
}

/** Shows `root` in this window, restoring its tabs; optionally opens `file` too. */
export async function openWorkspace(root: string, file?: string | null) {
  if (useWorkspace.getState().root) saveSession();
  const exists = await fs.exists(root);
  if (!exists) {
    useSettings.getState().removeRecentWorkspace(root);
    useUi.getState().toast("That folder no longer exists.", "error");
    return;
  }
  await useWorkspace.getState().setRoot(root);
  const session = await restoreSession(root);
  useTabs.getState().reset(session.tabs, session.active);
  if (file) {
    useTabs.getState().open(file);
    void useWorkspace.getState().revealPath(file);
  }
  useSettings.getState().addRecentWorkspace(root);
  void appWindow.setWorkspace(root);
  void fs.watch(root);
}

export async function closeWorkspace() {
  saveSession();
  await useWorkspace.getState().setRoot(null);
  useTabs.getState().reset();
  void appWindow.setWorkspace(null);
}

export async function chooseAndOpenFolder() {
  const folder = await pickFolder();
  if (folder) await openWorkspace(folder);
}
