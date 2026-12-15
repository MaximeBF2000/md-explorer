import { useCallback, useEffect, useRef, useState } from "react";
import { useDocument } from "@/hooks/useDocument";
import { useViewModes } from "@/store/viewModes";
import { findRegistry } from "@/store/find";
import { CodeEditor } from "@/components/viewers/CodeEditor";
import { LoadingState, ErrorState } from "@/components/viewers/states";
import { CsvGrid, type GridEdits } from "./CsvGrid";
import { parseCsv, serializeCsv, type CsvData } from "./csvModel";

/** CSV / TSV files as an editable table (or raw text). */
export function CsvView({ path, active }: { path: string; active: boolean }) {
  const doc = useDocument(path);
  const mode = useViewModes((s) => s.modes[path] ?? "rich");
  const [data, setData] = useState<CsvData | null>(null);
  const [hasHeader, setHasHeader] = useState(true);
  const [filter, setFilter] = useState("");
  const [rawVersion, setRawVersion] = useState(0);
  const dataRef = useRef<CsvData | null>(null);
  dataRef.current = data;
  const rawText = useRef("");

  useEffect(() => {
    if (doc.status !== "ready") return;
    setData(parseCsv(doc.text, path));
    rawText.current = doc.text;
    setRawVersion((v) => v + 1);
  }, [doc.status, doc.version, doc.text, path]);

  // Keep both views in sync when switching.
  const previousMode = useRef(mode);
  useEffect(() => {
    if (previousMode.current === mode) return;
    previousMode.current = mode;
    if (mode === "raw" && dataRef.current) {
      rawText.current = serializeCsv(dataRef.current);
      setRawVersion((v) => v + 1);
    } else if (mode === "rich") {
      setData(parseCsv(rawText.current, path));
    }
  }, [mode, path]);

  const { markDirty } = doc;
  const update = useCallback(
    (change: (rows: string[][]) => string[][]) => {
      setData((current) => {
        if (!current) return current;
        const next = { ...current, rows: change(current.rows.map((r) => [...r])) };
        markDirty(() => serializeCsv(next));
        return next;
      });
    },
    [markDirty],
  );

  const edits: GridEdits = {
    setCell: (row, col, value) => update((rows) => ((rows[row][col] = value), rows)),
    insertRow: (at) => update((rows) => (rows.splice(at, 0, Array(rows[0]?.length ?? 1).fill("")), rows)),
    deleteRow: (row) => update((rows) => (rows.length > 1 ? rows.filter((_, i) => i !== row) : rows)),
    insertColumn: (at) => update((rows) => rows.map((r, i) => (r.splice(at, 0, i === 0 && hasHeader ? "New column" : ""), r))),
    deleteColumn: (col) => update((rows) => rows.map((r) => r.filter((_, i) => i !== col))),
  };

  // Find-in-file filters the rows.
  useEffect(() => {
    if (mode !== "rich") return;
    return findRegistry.register(path, {
      search(query) {
        setFilter(query);
        const rows = dataRef.current?.rows ?? [];
        const q = query.toLowerCase();
        const count = q ? rows.slice(hasHeader ? 1 : 0).filter((r) => r.some((c) => c.toLowerCase().includes(q))).length : 0;
        return { count, current: count ? 0 : -1, fuzzy: false };
      },
      next: () => ({ count: 0, current: -1, fuzzy: false }),
      previous: () => ({ count: 0, current: -1, fuzzy: false }),
      clear: () => setFilter(""),
    });
  }, [path, mode, hasHeader]);

  if (doc.status === "loading" || !data) return <LoadingState />;
  if (doc.status === "error") return <ErrorState message={doc.error} />;

  if (mode === "raw") {
    return (
      <CodeEditor
        path={path}
        text={rawText.current}
        version={rawVersion}
        active={active}
        onChange={(get) => {
          rawText.current = get();
          markDirty(get);
        }}
      />
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-9 shrink-0 items-center gap-3 border-b border-line px-4 text-[12px] text-muted">
        <span>
          {data.rows.length - (hasHeader ? 1 : 0)} rows · {data.rows[0]?.length ?? 0} columns
        </span>
        <span className="text-faint">·</span>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} className="accent-[var(--accent)]" />
          First row is a header
        </label>
        {filter && (
          <>
            <span className="text-faint">·</span>
            <span>Filtered by “{filter}”</span>
          </>
        )}
      </div>
      <div className="min-h-0 flex-1">
        <CsvGrid rows={data.rows} hasHeader={hasHeader} filter={filter} edits={edits} />
      </div>
    </div>
  );
}
