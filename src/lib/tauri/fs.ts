import { invoke, convertFileSrc } from "@tauri-apps/api/core";

export interface FileEntry {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  modified: number;
}

export const fs = {
  listDir: (path: string, showHidden: boolean) => invoke<FileEntry[]>("list_dir", { path, showHidden }),
  stat: (path: string) => invoke<FileEntry>("stat_path", { path }),
  readText: (path: string) => invoke<string>("read_text_file", { path }),
  writeText: (path: string, contents: string) => invoke<void>("write_text_file", { path, contents }),
  writeBinary: (path: string, contents: Uint8Array) =>
    invoke<void>("write_binary_file", { path, contents: Array.from(contents) }),
  createFile: (path: string, contents?: string) => invoke<string>("create_file", { path, contents }),
  createDir: (path: string) => invoke<string>("create_dir", { path }),
  rename: (from: string, to: string) => invoke<string>("rename_path", { from, to }),
  duplicate: (path: string) => invoke<string>("duplicate_path", { path }),
  trash: (paths: string[]) => invoke<void>("trash_paths", { paths }),
  exists: (path: string) => invoke<boolean>("path_exists", { path }),
  watch: (root: string) => invoke<void>("watch_workspace", { root }),
};

/** A URL the webview can load for a local file (images, video, PDF…). */
export function assetUrl(path: string): string {
  return convertFileSrc(path);
}
