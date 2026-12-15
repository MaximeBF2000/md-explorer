import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowDown, ArrowUp, Plus, Trash2, ArrowUpToLine, ArrowDownToLine, ArrowLeftToLine, ArrowRightToLine } from "lucide-react";
import { showContextMenu } from "@/components/ui/ContextMenu";
import { columnName, compareCells, initialWidths } from "./csvModel";

const ROW_HEIGHT = 30;
const INDEX_WIDTH = 52;

export interface GridEdits {
  setCell: (row: number, col: number, value: string) => void;
  insertRow: (at: number) => void;
  deleteRow: (row: number) => void;
  insertColumn: (at: number) => void;
  deleteColumn: (col: number) => void;
}

interface CsvGridProps {
  rows: string[][];
  hasHeader: boolean;
  /** Text to filter rows by (from find-in-file). */
  filter: string;
  edits: GridEdits;
}

interface Cell {
  row: number;
  col: number;
}

/** A virtualized, editable spreadsheet grid. Row numbers refer to `rows` indices. */
export function CsvGrid({ rows, hasHeader, filter, edits }: CsvGridProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [widths, setWidths] = useState(() => initialWidths(rows));
  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 } | null>(null);
  const [selected, setSelected] = useState<Cell | null>(null);
  const [editing, setEditing] = useState<Cell | null>(null);
  const columns = rows[0]?.length ?? 0;

  useEffect(() => {
    if (widths.length !== columns) setWidths((w) => [...w.slice(0, columns), ...initialWidths(rows).slice(w.length)]);
  }, [columns, rows, widths.length]);

  const header = hasHeader ? rows[0] : null;
  // Indices into `rows` of the body rows, after filtering and sorting.
  const order = useMemo(() => {
    let indices = rows.map((_, i) => i).slice(hasHeader ? 1 : 0);
    const query = filter.trim().toLowerCase();
    if (query) indices = indices.filter((i) => rows[i].some((cell) => cell.toLowerCase().includes(query)));
    if (sort) indices.sort((a, b) => compareCells(rows[a][sort.col] ?? "", rows[b][sort.col] ?? "") * sort.dir);
    return indices;
  }, [rows, hasHeader, filter, sort]);

  const virtualizer = useVirtualizer({
    count: order.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
  });

  const totalWidth = INDEX_WIDTH + widths.reduce((a, b) => a + b, 0) + 40;

  const move = (dRow: number, dCol: number) => {
    if (!selected) return;
    const position = order.indexOf(selected.row);
    const nextPos = Math.max(0, Math.min(order.length - 1, position + dRow));
    const col = Math.max(0, Math.min(columns - 1, selected.col + dCol));
    const row = order[nextPos] ?? selected.row;
    setSelected({ row, col });
    virtualizer.scrollToIndex(nextPos, { align: "auto" });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (editing || !selected) return;
    const keys: Record<string, [number, number]> = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (keys[e.key]) {
      e.preventDefault();
      move(...keys[e.key]);
    } else if (e.key === "Tab") {
      e.preventDefault();
      move(0, e.shiftKey ? -1 : 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      setEditing(selected);
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      edits.setCell(selected.row, selected.col, "");
    } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      edits.setCell(selected.row, selected.col, "");
      setEditing(selected);
    }
  };

  const rowMenu = (e: React.MouseEvent, row: number) =>
    showContextMenu(e, [
      { label: "Insert Row Above", icon: <ArrowUpToLine />, onSelect: () => edits.insertRow(row) },
      { label: "Insert Row Below", icon: <ArrowDownToLine />, onSelect: () => edits.insertRow(row + 1) },
      { type: "separator" },
      { label: "Delete Row", icon: <Trash2 />, danger: true, onSelect: () => edits.deleteRow(row) },
    ]);

  const columnMenu = (e: React.MouseEvent, col: number) =>
    showContextMenu(e, [
      { label: "Sort Ascending", icon: <ArrowUp />, onSelect: () => setSort({ col, dir: 1 }) },
      { label: "Sort Descending", icon: <ArrowDown />, onSelect: () => setSort({ col, dir: -1 }) },
      { label: "Clear Sort", disabled: !sort, onSelect: () => setSort(null) },
      { type: "separator" },
      { label: "Insert Column Left", icon: <ArrowLeftToLine />, onSelect: () => edits.insertColumn(col) },
      { label: "Insert Column Right", icon: <ArrowRightToLine />, onSelect: () => edits.insertColumn(col + 1) },
      { type: "separator" },
      { label: "Delete Column", icon: <Trash2 />, danger: true, disabled: columns <= 1, onSelect: () => edits.deleteColumn(col) },
    ]);

  return (
    <div ref={scroller} tabIndex={0} onKeyDown={onKeyDown} className="h-full overflow-auto outline-none">
      <div style={{ width: totalWidth, minWidth: "100%" }}>
        {/* Header */}
        <div className="sticky top-0 z-10 flex border-b border-line-strong bg-sidebar text-[12px]" style={{ height: ROW_HEIGHT + 2 }}>
          <div className="sticky left-0 z-10 shrink-0 border-r border-line bg-sidebar" style={{ width: INDEX_WIDTH }} />
          {Array.from({ length: columns }, (_, c) => (
            <div
              key={c}
              onClick={() => setSort((s) => (s?.col === c ? (s.dir === 1 ? { col: c, dir: -1 } : null) : { col: c, dir: 1 }))}
              onContextMenu={(e) => columnMenu(e, c)}
              className="group relative flex shrink-0 items-center gap-1 border-r border-line px-2.5 font-semibold text-fg hover:bg-hover"
              style={{ width: widths[c] }}
              title="Click to sort · right-click for more"
            >
              <span className="truncate">{header ? header[c] || columnName(c) : columnName(c)}</span>
              {sort?.col === c && (sort.dir === 1 ? <ArrowUp className="h-3 w-3 shrink-0 text-accent" /> : <ArrowDown className="h-3 w-3 shrink-0 text-accent" />)}
              <ColumnResizer onResize={(dx) => setWidths((w) => w.map((x, i) => (i === c ? Math.max(60, x + dx) : x)))} />
            </div>
          ))}
          <button
            onClick={() => edits.insertColumn(columns)}
            className="flex w-10 shrink-0 items-center justify-center text-faint hover:bg-hover hover:text-fg"
            title="Add column"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Body */}
        <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((item) => {
            const rowIndex = order[item.index];
            const row = rows[rowIndex];
            if (!row) return null;
            return (
              <div
                key={rowIndex}
                className="absolute left-0 flex border-b border-line text-[12.5px] hover:bg-hover/60"
                style={{ top: item.start, height: ROW_HEIGHT, width: "100%" }}
              >
                <div
                  onContextMenu={(e) => rowMenu(e, rowIndex)}
                  className="sticky left-0 z-[5] flex shrink-0 items-center justify-end border-r border-line bg-bg pr-2 font-mono text-[11px] text-faint"
                  style={{ width: INDEX_WIDTH }}
                >
                  {hasHeader ? rowIndex : rowIndex + 1}
                </div>
                {row.map((cell, c) => {
                  const isSelected = selected?.row === rowIndex && selected.col === c;
                  const isEditing = editing?.row === rowIndex && editing.col === c;
                  return (
                    <div
                      key={c}
                      onMouseDown={() => setSelected({ row: rowIndex, col: c })}
                      onDoubleClick={() => setEditing({ row: rowIndex, col: c })}
                      onContextMenu={(e) => rowMenu(e, rowIndex)}
                      className={clsx(
                        "relative flex shrink-0 items-center border-r border-line px-2.5",
                        isSelected && "outline-2 -outline-offset-2 outline-accent",
                        /^-?[\d.,]+%?$/.test(cell.trim()) && "justify-end font-mono text-[12px]",
                      )}
                      style={{ width: widths[c] }}
                    >
                      {isEditing ? (
                        <CellInput
                          initial={cell}
                          onDone={(value, moveDown) => {
                            if (value !== null && value !== cell) edits.setCell(rowIndex, c, value);
                            setEditing(null);
                            scroller.current?.focus();
                            if (moveDown) move(1, 0);
                          }}
                        />
                      ) : (
                        <span className="truncate">{cell}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <button
          onClick={() => edits.insertRow(rows.length)}
          className="flex h-8 w-full items-center gap-1.5 pl-4 text-[12px] text-faint hover:bg-hover hover:text-fg"
        >
          <Plus className="h-3.5 w-3.5" /> New row
        </button>
      </div>
    </div>
  );
}

function CellInput({ initial, onDone }: { initial: string; onDone: (value: string | null, moveDown: boolean) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <input
      autoFocus
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onDone(value, false)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") onDone(value, true);
        if (e.key === "Escape") onDone(null, false);
        if (e.key === "Tab") {
          e.preventDefault();
          onDone(value, false);
        }
      }}
      className="absolute inset-0 bg-elevated px-2.5 text-[12.5px] text-fg outline-2 -outline-offset-2 outline-accent"
    />
  );
}

function ColumnResizer({ onResize }: { onResize: (dx: number) => void }) {
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        let last = e.clientX;
        const onMove = (ev: MouseEvent) => {
          onResize(ev.clientX - last);
          last = ev.clientX;
        };
        const onUp = () => {
          window.removeEventListener("mousemove", onMove);
          window.removeEventListener("mouseup", onUp);
        };
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
      }}
      className="absolute -right-1 top-0 z-10 h-full w-2 cursor-col-resize hover:bg-accent/40"
    />
  );
}
