import { invoke } from "@tauri-apps/api/core";

export interface FileMatch {
  path: string;
  relative: string;
  score: number;
  indices: number[];
}

export interface LineMatch {
  line: number;
  preview: string;
  start: number;
  end: number;
}

export interface ContentMatch {
  path: string;
  relative: string;
  matches: LineMatch[];
}

export const search = {
  files: (root: string, query: string, limit = 40) =>
    invoke<FileMatch[]>("search_files", { root, query, limit }),
  content: (root: string, query: string, limit = 30) =>
    invoke<ContentMatch[]>("search_content", { root, query, limit }),
  allFiles: (root: string) => invoke<string[]>("list_workspace_files", { root }),
};
