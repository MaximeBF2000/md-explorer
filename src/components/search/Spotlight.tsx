import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Search, FilePlus, Command as CommandIcon, CornerDownLeft } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Kbd } from "@/components/ui/Kbd";
import { FileIcon } from "@/components/explorer/FileIcon";
import { useUi } from "@/store/ui";
import { useWorkspace } from "@/store/workspace";
import { createFile, openFile } from "@/actions/files";
import { basename, dirname } from "@/lib/path";
import { Highlighted } from "./Highlighted";
import { useSpotlightResults, type SpotlightItem } from "./useSpotlightResults";

/** ⌘K: one box to find files by name, text inside notes, or run a command (">"). */
export function Spotlight() {
  const open = useUi((s) => s.spotlightOpen);
  const close = () => useUi.getState().setSpotlight(false);
  return (
    <Modal open={open} onClose={close} position="top" className="w-[min(680px,calc(100vw-64px))]">
      <SpotlightBody onClose={close} />
    </Modal>
  );
}

function SpotlightBody({ onClose }: { onClose: () => void }) {
  const root = useWorkspace((s) => s.root);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const sections = useSpotlightResults(root, query);
  const items = useMemo(() => sections.flatMap((s) => s.items), [sections]);

  useEffect(() => setIndex(0), [query]);
  useEffect(() => {
    list.current?.querySelector(`[data-index="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  const choose = (item: SpotlightItem | undefined) => {
    if (!item) return;
    onClose();
    switch (item.kind) {
      case "file":
        openFile(item.match.path);
        void useWorkspace.getState().revealPath(item.match.path);
        break;
      case "content":
        openFile(item.file.path);
        void useWorkspace.getState().revealPath(item.file.path);
        useUi.getState().setPendingFind({ path: item.file.path, query: query.trim(), line: item.line.line });
        break;
      case "command":
        item.command.run();
        break;
      case "create":
        if (root) void createFile(root, item.name);
        break;
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || (e.key === "n" && e.ctrlKey)) {
      e.preventDefault();
      setIndex((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === "ArrowUp" || (e.key === "p" && e.ctrlKey)) {
      e.preventDefault();
      setIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(items[index]);
    }
  };

  let position = -1;
  return (
    <div className="flex max-h-[min(560px,72vh)] flex-col">
      <div className="flex items-center gap-3 border-b border-line px-4">
        {query.startsWith(">") ? <CommandIcon className="h-4 w-4 text-muted" /> : <Search className="h-4 w-4 text-muted" />}
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          spellCheck={false}
          placeholder={root ? "Search files and notes…   “>” for commands" : "Type “>” for commands"}
          className="h-12 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-faint"
        />
        <Kbd>esc</Kbd>
      </div>
      <div ref={list} className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {items.length === 0 && (
          <div className="px-3 py-8 text-center text-[13px] text-muted">
            {query.trim() ? "No results" : root ? "Start typing to search this folder" : "Open a folder to search it"}
          </div>
        )}
        {sections.map((section) => (
          <div key={section.title || "extra"}>
            {section.title && <div className="px-2.5 pb-1 pt-2.5 text-[11px] font-medium text-faint">{section.title}</div>}
            {section.items.map((item) => {
              position++;
              const i = position;
              return (
                <button
                  key={item.key}
                  data-index={i}
                  onMouseMove={() => setIndex(i)}
                  onClick={() => choose(item)}
                  className={clsx(
                    "flex w-full items-center gap-2.5 rounded-lg px-2.5 text-left",
                    item.kind === "content" ? "py-1.5" : "h-9",
                    i === index ? "bg-hover" : "",
                  )}
                >
                  <ItemRow item={item} />
                  {i === index && <CornerDownLeft className="ml-auto h-3.5 w-3.5 shrink-0 text-faint" />}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-4 border-t border-line bg-inset/50 px-4 py-1.5 text-[11px] text-faint">
        <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> navigate</span>
        <span className="flex items-center gap-1"><Kbd>↵</Kbd> open</span>
        <span className="flex items-center gap-1"><Kbd>&gt;</Kbd> commands</span>
      </div>
    </div>
  );
}

function ItemRow({ item }: { item: SpotlightItem }) {
  switch (item.kind) {
    case "file": {
      const { relative, indices } = item.match;
      const nameStart = relative.lastIndexOf("/") + 1;
      const folder = nameStart > 0 ? relative.slice(0, nameStart - 1) : "";
      return (
        <>
          <FileIcon path={item.match.path} />
          <span className="truncate text-[13.5px] text-fg">
            <Highlighted text={relative.slice(nameStart)} indices={indices} offset={nameStart} />
          </span>
          {folder && (
            <span className="truncate text-[12px] text-faint">
              <Highlighted text={folder} indices={indices} />
            </span>
          )}
        </>
      );
    }
    case "content": {
      const { preview, start, end, line } = item.line;
      const bytes = new TextEncoder().encode(preview);
      const decode = (a: number, b: number) => new TextDecoder().decode(bytes.slice(a, b));
      return (
        <>
          <FileIcon path={item.file.path} className="mt-0.5 self-start" />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="truncate text-[12.5px] font-medium text-fg">{basename(item.file.path)}</span>
              <span className="truncate text-[11px] text-faint">
                {dirname(item.file.relative) === "/" || !item.file.relative.includes("/") ? "" : dirname(item.file.relative).replace(/^\//, "")} · line {line}
              </span>
            </span>
            <span className="block truncate text-[12.5px] text-muted">
              {decode(0, start)}
              <mark className="rounded-sm bg-[var(--highlight)] px-0.5 text-fg">{decode(start, end)}</mark>
              {decode(end, bytes.length)}
            </span>
          </span>
        </>
      );
    }
    case "command":
      return (
        <>
          <CommandIcon className="h-[15px] w-[15px] text-muted" />
          <span className="text-[13.5px] text-fg">
            <Highlighted text={item.command.title} indices={item.indices} />
          </span>
          {item.command.shortcut && <span className="ml-auto pr-2 text-[11.5px] text-faint">{item.command.shortcut}</span>}
        </>
      );
    case "create":
      return (
        <>
          <FilePlus className="h-[15px] w-[15px] text-accent" />
          <span className="text-[13.5px] text-fg">
            Create note <span className="font-medium">“{item.name}”</span>
          </span>
        </>
      );
  }
}
