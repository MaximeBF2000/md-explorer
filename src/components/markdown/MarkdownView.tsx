import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { useDocument } from "@/hooks/useDocument";
import { useSettings } from "@/store/settings";
import { useViewModes } from "@/store/viewModes";
import { joinFrontmatter, splitFrontmatter } from "@/lib/markdown/frontmatter";
import { registerDictationTarget } from "@/components/dictation/dictationStore";
import { CodeEditor } from "@/components/viewers/CodeEditor";
import { LoadingState, ErrorState } from "@/components/viewers/states";
import { RichEditor } from "./RichEditor";
import { FrontmatterPanel } from "./FrontmatterPanel";

/**
 * A markdown file, shown rich (default) or as raw text. Switching modes carries
 * unsaved edits across.
 */
export function MarkdownView({ path, active }: { path: string; active: boolean }) {
  const doc = useDocument(path);
  const defaultMode = useSettings((s) => s.defaultMarkdownMode);
  const wide = useSettings((s) => s.wideEditor);
  const lineNumbers = useSettings((s) => s.lineNumbers);
  const mode = useViewModes((s) => s.modes[path] ?? defaultMode);

  // The text currently shown, and a counter that tells editors to reload it.
  const [text, setText] = useState(doc.text);
  const [version, setVersion] = useState(0);
  const frontmatter = useRef<string | null>(null);
  const getLatest = useRef<() => string>(() => doc.text);

  useEffect(() => {
    if (doc.status !== "ready") return;
    const split = splitFrontmatter(doc.text);
    frontmatter.current = split.frontmatter;
    setText(doc.text);
    getLatest.current = () => doc.text;
    setVersion((v) => v + 1);
  }, [doc.status, doc.version, doc.text]);

  const markDirty = doc.markDirty;
  const onRichChange = useCallback(
    (getBody: () => string) => {
      getLatest.current = () => joinFrontmatter(frontmatter.current, getBody());
      markDirty(() => getLatest.current());
    },
    [markDirty],
  );
  const onRawChange = useCallback(
    (getText: () => string) => {
      getLatest.current = getText;
      markDirty(getText);
    },
    [markDirty],
  );

  // When the mode changes, hand the latest text to the other editor.
  const previousMode = useRef(mode);
  useEffect(() => {
    if (previousMode.current === mode) return;
    previousMode.current = mode;
    const latest = getLatest.current();
    frontmatter.current = splitFrontmatter(latest).frontmatter;
    setText(latest);
    setVersion((v) => v + 1);
  }, [mode]);

  // Raw mode receives dictation as plain text at the end of the selection.
  useEffect(() => {
    if (mode !== "raw") return;
    return registerDictationTarget(path, (dictated) => {
      const latest = getLatest.current();
      const next = latest.endsWith("\n") || latest === "" ? latest + dictated : `${latest} ${dictated}`;
      setText(next);
      setVersion((v) => v + 1);
      onRawChange(() => next);
    });
  }, [mode, path, onRawChange]);

  if (doc.status === "loading") return <LoadingState />;
  if (doc.status === "error") return <ErrorState message={doc.error} />;

  if (mode === "raw") {
    return (
      <div className={clsx("h-full", wide && "wide-editor")}>
        <CodeEditor
          key={`raw-${version}`}
          path={path}
          languagePath="note.md"
          text={text}
          version={version}
          onChange={onRawChange}
          lineNumbers={lineNumbers}
          wrap
          prose
          active={active}
        />
      </div>
    );
  }

  const split = splitFrontmatter(text);
  return (
    <div className="markdown-scroll h-full overflow-y-auto" data-markdown-scroll>
      <div className={clsx("mx-auto px-14 pt-12 [--gutter:3.5rem]", wide ? "max-w-[1100px]" : "max-w-[760px]")}>
        {split.frontmatter !== null && (
          <FrontmatterPanel
            key={version}
            value={split.frontmatter}
            onChange={(value) => {
              frontmatter.current = value;
              const current = getLatest.current();
              const body = splitFrontmatter(current).body;
              getLatest.current = () => joinFrontmatter(value, body);
              markDirty(() => getLatest.current());
            }}
          />
        )}
        <RichEditor path={path} markdown={split.body} version={version} active={active} onChange={onRichChange} />
      </div>
    </div>
  );
}
