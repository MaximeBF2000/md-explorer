import { useEffect, useState } from "react";
import { search, type ContentMatch, type FileMatch } from "@/lib/tauri/search";
import { listCommands, type Command } from "@/lib/commands";
import { fuzzyMatch } from "@/lib/fuzzy";
import { relative } from "@/lib/path";
import { useTabs } from "@/store/tabs";

export type SpotlightItem =
  | { kind: "file"; key: string; match: FileMatch }
  | { kind: "content"; key: string; file: ContentMatch; line: ContentMatch["matches"][number] }
  | { kind: "command"; key: string; command: Command; indices: number[] }
  | { kind: "create"; key: string; name: string };

export interface SpotlightSections {
  title: string;
  items: SpotlightItem[];
}

/** Runs the searches behind the palette as the query changes. */
export function useSpotlightResults(root: string | null, query: string): SpotlightSections[] {
  const [files, setFiles] = useState<FileMatch[]>([]);
  const [content, setContent] = useState<ContentMatch[]>([]);
  const recent = useTabs((s) => s.recent);
  const isCommand = query.startsWith(">");
  const trimmed = query.trim();

  useEffect(() => {
    if (!root || isCommand || !trimmed) {
      setFiles([]);
      return;
    }
    let stale = false;
    const timer = window.setTimeout(() => {
      search.files(root, trimmed, 30).then((r) => !stale && setFiles(r)).catch(() => {});
    }, 40);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [root, trimmed, isCommand]);

  useEffect(() => {
    if (!root || isCommand || trimmed.length < 2) {
      setContent([]);
      return;
    }
    let stale = false;
    const timer = window.setTimeout(() => {
      search.content(root, trimmed, 30).then((r) => !stale && setContent(r)).catch(() => {});
    }, 180);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [root, trimmed, isCommand]);

  if (isCommand) {
    const q = query.slice(1).trim();
    const commands = listCommands()
      .map((command) => ({ command, match: fuzzyMatch(q, command.title) }))
      .filter((r) => r.match)
      .sort((a, b) => (q ? b.match!.score - a.match!.score : a.command.title.localeCompare(b.command.title)))
      .map(({ command, match }): SpotlightItem => ({ kind: "command", key: command.id, command, indices: match!.indices }));
    return [{ title: "Commands", items: commands }];
  }

  if (!trimmed) {
    const items = recent.slice(0, 12).map(
      (path): SpotlightItem => ({
        kind: "file",
        key: path,
        match: { path, relative: root ? relative(root, path) : path, score: 0, indices: [] },
      }),
    );
    return items.length ? [{ title: "Recent", items }] : [];
  }

  const sections: SpotlightSections[] = [];
  if (files.length) sections.push({ title: "Files", items: files.map((match) => ({ kind: "file", key: match.path, match })) });
  const lines: SpotlightItem[] = content.flatMap((file) =>
    file.matches.map((line): SpotlightItem => ({ kind: "content", key: `${file.path}:${line.line}`, file, line })),
  );
  if (lines.length) sections.push({ title: "In notes", items: lines.slice(0, 60) });
  const exact = files.some((f) => f.relative.toLowerCase().replace(/\.md$/, "") === trimmed.toLowerCase());
  if (!exact && root) sections.push({ title: "", items: [{ kind: "create", key: "create", name: trimmed }] });
  return sections;
}
