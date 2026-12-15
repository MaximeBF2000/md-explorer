import { homeDir } from "@tauri-apps/api/path";
import { system } from "@/lib/tauri/app";
import { fs } from "@/lib/tauri/fs";
import { basename, resolve } from "@/lib/path";
import { openFile } from "@/actions/files";
import { useWorkspace } from "@/store/workspace";
import { useUi } from "@/store/ui";

/** Has an explicit web scheme. */
export const isWebLink = (href: string) => /^(https?:|mailto:)/i.test(href);

/** A bare domain such as `google.com`, `www.site.org/page` or `localhost:3000`. */
const BARE_DOMAIN = /^(localhost|[\w-]+(\.[\w-]+)+)(:\d+)?([/?#]\S*)?$/i;
const LOOKS_LIKE_PATH = /^(\/|~|\.{1,2}\/|file:)/i;

/** Best guess without touching the disk (for showing an icon while typing). */
export function guessLinkKind(value: string): "web" | "file" {
  const v = value.trim();
  if (isWebLink(v)) return "web";
  if (LOOKS_LIKE_PATH.test(v)) return "file";
  return BARE_DOMAIN.test(v) ? "web" : "file";
}

/**
 * Decides whether a link points to the web or to a file. A bare domain is a web link,
 * unless a file of that name exists next to the note (e.g. `notes.md`).
 */
async function linkKind(value: string, baseDir: string): Promise<"web" | "file"> {
  if (guessLinkKind(value) === "file") return "file";
  if (isWebLink(value)) return "web";
  return (await fs.exists(resolve(baseDir, value)).catch(() => false)) ? "file" : "web";
}

const withProtocol = (href: string) => (isWebLink(href) ? href : `https://${href}`);

let home: string | null = null;
async function expandHome(path: string): Promise<string> {
  if (!path.startsWith("~")) return path;
  home ??= await homeDir().catch(() => null);
  return home ? home.replace(/\/$/, "") + path.slice(1) : path;
}

/** Cleans up a pasted file path: quotes, `file://`, `~` and escaped spaces. */
async function normalizePath(raw: string): Promise<string> {
  let path = raw.trim().replace(/^["']|["']$/g, "");
  if (path.startsWith("file://")) path = decodeURI(path.slice(7));
  path = path.replace(/\\ /g, " ");
  return expandHome(path);
}

/**
 * Turns what the user typed or pasted (a URL, a bare domain or a file path) into link text
 * and href. Web links get `https://` when they have no scheme; files get an absolute path.
 */
export async function linkFor(raw: string, baseDir: string): Promise<{ text: string; href: string } | null> {
  const value = raw.trim();
  if (!value) return null;
  if ((await linkKind(value, baseDir)) === "web") {
    return { text: value.replace(/^https?:\/\//i, "").replace(/\/$/, ""), href: withProtocol(value) };
  }
  const path = resolve(baseDir, await normalizePath(value));
  return { text: basename(path) || path, href: encodeURI(path) };
}

/** The href to store for a link typed in the selection toolbar. */
export async function hrefFor(raw: string, baseDir: string): Promise<string> {
  return (await linkFor(raw, baseDir))?.href ?? "";
}

const isNote = (path: string) => /\.(md|markdown|mdx)$/i.test(path);

/**
 * Opens a link from a note. Web links open in the browser. Notes in the workspace open in
 * a tab; any other file or folder is shown in Finder.
 */
export async function followLink(href: string, baseDir: string) {
  if (href.startsWith("#")) return;
  if ((await linkKind(href, baseDir)) === "web") {
    await system.openUrl(withProtocol(href));
    return;
  }
  let target = href.split("#")[0];
  try {
    target = decodeURI(target);
  } catch {
    // Use it as written.
  }
  const path = resolve(baseDir, await normalizePath(target));
  const root = useWorkspace.getState().root;
  const inWorkspace = (p: string) => !!root && p.startsWith(`${root}/`);

  for (const candidate of [path, `${path}.md`]) {
    if (!(await fs.exists(candidate))) continue;
    if (isNote(candidate) && inWorkspace(candidate)) {
      openFile(candidate);
      void useWorkspace.getState().revealPath(candidate);
    } else {
      await system.reveal(candidate);
    }
    return;
  }
  useUi.getState().toast(`“${href}” was not found.`, "error");
}
