/**
 * Development only: a fake Tauri backend with an in-memory workspace, so the UI can be
 * worked on in a plain browser (`pnpm dev`). Never included when running inside Tauri.
 */
import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";

const ROOT = "/Users/demo/Notes";

const files: Record<string, string> = {
  [`${ROOT}/Welcome.md`]: `---
title: Welcome
tags: [intro]
---

# Welcome to MDExplorer

This is your **second brain**. Type \`/\` for commands, select text to *Ask AI*.

## Today

- [x] Install MDExplorer
- [ ] Write the weekly review
- [ ] Try dictation with ⌘D

> Notes are plain markdown files: Q&A, snake_case and 2 * 3 stay as written.

| Project | Status | Owner |
| ------- | ------ | ----- |
| Website | Doing  | Ana   |
| Mobile  | Todo   | Ben   |

\`\`\`ts
const brain = new SecondBrain({ local: true });
\`\`\`
`,
  [`${ROOT}/Projects/Roadmap.md`]: "# Roadmap\n\n1. Ship v1\n2. Gather feedback\n",
  [`${ROOT}/Projects/budget.csv`]: "Item,Cost,Category\nLaptop,2400,Hardware\nDesk,450,Furniture\nMonitor,800,Hardware\n",
  [`${ROOT}/Journal/2026-12-15.md`]: "# Tuesday\n\nIdeas about the second brain system.\n",
  [`${ROOT}/scripts/sync.ts`]: "export async function sync(dir: string) {\n  // TODO\n  return dir;\n}\n",
  [`${ROOT}/README.md`]: "# Notes\n\nMy notes.\n",
};
const dirs = new Set([ROOT, `${ROOT}/Projects`, `${ROOT}/Journal`, `${ROOT}/scripts`]);

const parent = (p: string) => p.slice(0, p.lastIndexOf("/"));
const entry = (path: string) => ({
  name: path.slice(path.lastIndexOf("/") + 1),
  path,
  isDir: dirs.has(path),
  size: files[path]?.length ?? 0,
  modified: Date.now(),
});

export function installMockBackend() {
  mockWindows("workspace-0");
  window.__MDX_INIT__ = { root: ROOT, file: null, restore: false };
  mockIPC(
    (cmd, args) => {
      const a = (args ?? {}) as Record<string, any>;
      switch (cmd) {
        case "list_dir":
          return [...dirs, ...Object.keys(files)]
            .filter((p) => p !== a.path && parent(p) === a.path)
            .map(entry)
            .sort((x, y) => Number(y.isDir) - Number(x.isDir) || x.name.localeCompare(y.name));
        case "read_text_file":
          if (!(a.path in files)) throw new Error("not found");
          return files[a.path];
        case "write_text_file":
          files[a.path] = a.contents;
          return null;
        case "create_file":
          files[a.path] = a.contents ?? "";
          return a.path;
        case "create_dir":
          dirs.add(a.path);
          return a.path;
        case "rename_path":
          if (files[a.from] !== undefined) {
            files[a.to] = files[a.from];
            delete files[a.from];
          }
          return a.to;
        case "trash_paths":
          for (const p of a.paths) delete files[p];
          return null;
        case "path_exists":
          return a.path in files || dirs.has(a.path);
        case "stat_path":
          return entry(a.path);
        case "search_files": {
          const q = String(a.query).toLowerCase();
          return Object.keys(files)
            .map((path) => ({ path, relative: path.slice(ROOT.length + 1) }))
            .filter((f) => [...q].every((ch) => f.relative.toLowerCase().includes(ch)))
            .map((f) => ({ ...f, score: 1, indices: [] }));
        }
        case "search_content": {
          const q = String(a.query).toLowerCase();
          return Object.entries(files)
            .map(([path, text]) => ({
              path,
              relative: path.slice(ROOT.length + 1),
              matches: text
                .split("\n")
                .map((line, i) => ({ line: i + 1, preview: line, start: line.toLowerCase().indexOf(q), end: line.toLowerCase().indexOf(q) + q.length }))
                .filter((m) => m.start >= 0),
            }))
            .filter((r) => r.matches.length);
        }
        case "list_workspace_files":
          return Object.keys(files).map((p) => p.slice(ROOT.length + 1));
        case "ai_list_models":
          return ["qwen4:35b-a3b-nvfp4"];
        case "dictation_status":
          return { modelPath: "/models/parakeet-ultra-Q8_0.gguf", recording: false };
        case "shell_integration_status":
          return { cliPath: null, quickActionInstalled: false };
        default:
          return null;
      }
    },
    { shouldMockEvents: true },
  );
}
