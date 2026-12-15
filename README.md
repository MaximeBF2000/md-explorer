# MDExplorer

A calm, fast macOS app for your folders and notes: a file explorer, a markdown editor with a
touch of Notion, local dictation and local AI. It's built with Tauri 2 (Rust), React, TypeScript
and Tailwind.

## Install

```sh
./scripts/install.sh            # build + install
./scripts/install.sh --skip-build
```

This installs:

- `MDExplorer.app` into `/Applications`
- the `mdeditor` command (`/opt/homebrew/bin`, `/usr/local/bin` or `~/.local/bin`)
- the Finder Quick Action **Open in MDExplorer**: right-click a folder or file →
  **Quick Actions** (or **Services**) → **Open in MDExplorer**

macOS has no **Open With** entry for folders, so the Quick Action is how you open them from
Finder. For files, **Open With** also lists MDExplorer (markdown, text, code, CSV, images,
media).

```sh
mdeditor .                 # open the current folder as a workspace
mdeditor ./my-folder/
mdeditor notes/today.md    # open a file in its folder's workspace
```

## Develop

```sh
pnpm install
pnpm app:dev      # the desktop app with hot reload
pnpm dev          # the frontend alone in a browser, with an in-memory mock backend
pnpm test         # vitest (markdown round trip, fuzzy search…)
pnpm typecheck
cd src-tauri && cargo test
```

The Rust toolchain on this machine is 1.93, so the `tauri` crate is pinned to 2.12 and the
npm `@tauri-apps/*` packages are pinned to match (`src-tauri/.cargo/config.toml` enables the
MSRV-aware resolver fallback).

## Features

| Area | What you get |
| --- | --- |
| Workspace | File tree with drag-to-move, inline rename and create, trash, and live updates from disk. Tabs with preview tabs and drag reorder. Your session is restored per folder. |
| Markdown | Rich editor by default (⌘E for raw). Markdown shortcuts (`## `, `- `, `[] `, `> `, ` ``` `), a `/` menu, tables, tasks, code highlighting, pasted or dropped images saved to `assets/`, a frontmatter panel, and autosave. |
| Viewers | Code and text (CodeMirror), images, video and audio, PDF, and CSV as an editable, sortable, virtualized grid. |
| Search | ⌘K opens a spotlight with fuzzy file names, full-text search across notes and `>` commands. ⌘F searches the current file, exactly or fuzzily. |
| Dictation | ⌘D, or `/Dictate`, records with a sound-reactive waveform. It's transcribed locally by Parakeet Ultra (GGUF, Metal) and shows live partial text. |
| AI | Select text and choose **Ask AI**, or type `/AI` to write in place. Results stream from Ollama and you can Replace, Insert below or Try again. |
| Theme | ⌘L toggles light and dark. |

## Local models

- **Speech:** the app looks for `parakeet-ultra-Q8_0.gguf` in Settings → Dictation, the app's
  data folder, the Hugging Face cache (`handy-computer/parakeet-ultra-gguf`) and Handy's model
  folder. If it isn't found, Settings offers a download.
- **AI:** Ollama at `http://localhost:11434`, model `qwen4:35b` by default. A model name
  resolves by prefix, so `qwen4:35b` uses `qwen4:35b-a3b-nvfp4` when that's what is installed.

## Layout

```
src-tauri/src/
  fs/            file commands (atomic writes, trash, natural sort)
  search/        workspace index, fuzzy file names, content search
  dictation/     mic capture, resampling, model lookup, transcription worker
  ai.rs          Ollama streaming chat
  watcher.rs     debounced file-system events per window
  windows.rs     one window per workspace, Finder/CLI open handling
  menu.rs        native menu → frontend commands
src/
  components/    explorer, tabs, viewers, markdown (editor, slash menu, AI), csv, search, dictation, settings
  store/         zustand stores (settings, workspace, tabs, ui…)
  actions/       file, tab and workspace operations
  hooks/         document loading/autosave, shortcuts, window events, theme
  lib/           tauri bindings, path/fuzzy/markdown helpers
```
