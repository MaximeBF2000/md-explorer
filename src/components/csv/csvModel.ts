import Papa from "papaparse";
import { extname } from "@/lib/path";

export interface CsvData {
  rows: string[][];
  delimiter: string;
  newline: "\n" | "\r\n";
}

export function parseCsv(text: string, path: string): CsvData {
  const delimiter = extname(path) === "tsv" ? "\t" : "";
  const result = Papa.parse<string[]>(text, { delimiter, skipEmptyLines: "greedy" });
  const rows = result.data.map((row) => row.map((cell) => cell ?? ""));
  const width = Math.max(1, ...rows.map((r) => r.length));
  return {
    rows: rows.length ? rows.map((r) => pad(r, width)) : [pad([], width)],
    delimiter: result.meta.delimiter || ",",
    newline: text.includes("\r\n") ? "\r\n" : "\n",
  };
}

export function serializeCsv(data: CsvData): string {
  return Papa.unparse(data.rows, { delimiter: data.delimiter, newline: data.newline }) + data.newline;
}

function pad(row: string[], width: number): string[] {
  return row.length >= width ? row : [...row, ...Array(width - row.length).fill("")];
}

/** Spreadsheet-style column names: A, B, … Z, AA, AB… */
export function columnName(index: number): string {
  let name = "";
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

/** Compares cells numerically when both look like numbers, otherwise naturally as text. */
export function compareCells(a: string, b: string): number {
  const na = Number(a.replace(/[, ]/g, ""));
  const nb = Number(b.replace(/[, ]/g, ""));
  if (a.trim() !== "" && b.trim() !== "" && !Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

/** A starting width for each column, from its content. */
export function initialWidths(rows: string[][]): number[] {
  const width = rows[0]?.length ?? 0;
  const sample = rows.slice(0, 200);
  return Array.from({ length: width }, (_, c) => {
    const longest = Math.max(4, ...sample.map((r) => (r[c] ?? "").length));
    return Math.min(360, Math.max(90, longest * 7.4 + 28));
  });
}
