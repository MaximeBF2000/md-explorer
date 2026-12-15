import { fuzzyMatch } from "./fuzzy";

export interface TextRange {
  from: number;
  to: number;
}

/**
 * Finds `query` in `text`: every exact (case-insensitive unless the query has capitals)
 * occurrence; when there is none, falls back to fuzzy matches line by line.
 */
export function findInText(text: string, query: string): { ranges: TextRange[]; fuzzy: boolean } {
  if (!query) return { ranges: [], fuzzy: false };
  const caseSensitive = /[A-Z]/.test(query);
  const haystack = caseSensitive ? text : text.toLowerCase();
  const needle = caseSensitive ? query : query.toLowerCase();
  const ranges: TextRange[] = [];
  let at = haystack.indexOf(needle);
  while (at !== -1 && ranges.length < 5000) {
    ranges.push({ from: at, to: at + needle.length });
    at = haystack.indexOf(needle, at + Math.max(needle.length, 1));
  }
  if (ranges.length > 0 || query.length < 3) return { ranges, fuzzy: false };

  // Fuzzy fallback: highlight the characters that matched, on each matching line.
  let offset = 0;
  for (const line of text.split("\n")) {
    const match = line.length < 2000 ? fuzzyMatch(query, line) : null;
    if (match && match.indices.length > 0) {
      const spread = match.indices[match.indices.length - 1] - match.indices[0];
      if (spread <= query.length * 4) {
        for (const run of groupRuns(match.indices)) {
          ranges.push({ from: offset + run.from, to: offset + run.to });
        }
      }
    }
    offset += line.length + 1;
    if (ranges.length > 2000) break;
  }
  return { ranges, fuzzy: true };
}

function groupRuns(indices: number[]): TextRange[] {
  const runs: TextRange[] = [];
  for (const i of indices) {
    const last = runs[runs.length - 1];
    if (last && last.to === i) last.to = i + 1;
    else runs.push({ from: i, to: i + 1 });
  }
  return runs;
}
