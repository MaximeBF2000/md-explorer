import { extname, basename } from "./path";

export type FileKind = "markdown" | "csv" | "image" | "video" | "audio" | "pdf" | "code" | "binary";

const IMAGE = ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico", "avif", "heic", "tiff"];
const VIDEO = ["mp4", "mov", "webm", "m4v", "ogv"];
const AUDIO = ["mp3", "wav", "m4a", "aac", "ogg", "flac", "opus"];
const BINARY = [
  "zip", "gz", "tar", "rar", "7z", "dmg", "pkg", "exe", "dll", "dylib", "so", "bin", "o", "a",
  "woff", "woff2", "ttf", "otf", "eot", "sqlite", "db", "gguf", "onnx", "safetensors", "pt",
  "class", "jar", "wasm", "psd", "ai", "sketch", "fig", "docx", "xlsx", "pptx", "pages", "numbers", "key",
];

export function fileKind(path: string): FileKind {
  const ext = extname(path);
  if (["md", "markdown", "mdx", "mdown"].includes(ext)) return "markdown";
  if (["csv", "tsv"].includes(ext)) return "csv";
  if (IMAGE.includes(ext)) return "image";
  if (VIDEO.includes(ext)) return "video";
  if (AUDIO.includes(ext)) return "audio";
  if (ext === "pdf") return "pdf";
  if (BINARY.includes(ext)) return "binary";
  return "code";
}

/** Kinds whose content is text we can edit and save. */
export function isTextKind(kind: FileKind): boolean {
  return kind === "markdown" || kind === "csv" || kind === "code";
}

/** A human label for the status bar. */
export function languageLabel(path: string): string {
  const ext = extname(path);
  const name = basename(path).toLowerCase();
  const special: Record<string, string> = { dockerfile: "Dockerfile", makefile: "Makefile" };
  if (special[name]) return special[name];
  const labels: Record<string, string> = {
    md: "Markdown", markdown: "Markdown", mdx: "MDX", ts: "TypeScript", tsx: "TypeScript React",
    js: "JavaScript", jsx: "JavaScript React", mjs: "JavaScript", cjs: "JavaScript", rs: "Rust",
    py: "Python", go: "Go", rb: "Ruby", java: "Java", kt: "Kotlin", swift: "Swift", c: "C",
    h: "C", cpp: "C++", hpp: "C++", cs: "C#", php: "PHP", sh: "Shell", zsh: "Shell", bash: "Shell",
    json: "JSON", yaml: "YAML", yml: "YAML", toml: "TOML", xml: "XML", html: "HTML", css: "CSS",
    scss: "SCSS", sql: "SQL", csv: "CSV", tsv: "TSV", txt: "Plain Text", lua: "Lua", vue: "Vue",
    svelte: "Svelte", dart: "Dart", ex: "Elixir", r: "R", tex: "LaTeX",
  };
  return labels[ext] ?? (ext ? ext.toUpperCase() : "Plain Text");
}
