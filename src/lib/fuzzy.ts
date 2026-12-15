/**
 * A small fuzzy matcher (characters in order, bonuses for word starts and runs).
 * Used for menus and in-file search; workspace file search runs in Rust.
 */

export interface FuzzyResult {
  score: number;
  /** Indices of matched characters in the candidate. */
  indices: number[];
}

const WORD_BOUNDARY = /[\s\-_/.()[\]]/;

export function fuzzyMatch(query: string, candidate: string): FuzzyResult | null {
  const q = query.toLowerCase().replace(/\s+/g, "");
  if (!q) return { score: 0, indices: [] };
  const c = candidate.toLowerCase();
  const indices: number[] = [];
  let score = 0;
  let qi = 0;
  let previous = -2;
  for (let ci = 0; ci < c.length && qi < q.length; ci++) {
    if (c[ci] !== q[qi]) continue;
    let bonus = 1;
    if (ci === 0 || WORD_BOUNDARY.test(candidate[ci - 1])) bonus += 6;
    if (previous === ci - 1) bonus += 4;
    if (candidate[ci] !== c[ci] && ci > 0 && candidate[ci - 1] === c[ci - 1]) bonus += 3; // camelCase hump
    score += bonus;
    indices.push(ci);
    previous = ci;
    qi++;
  }
  if (qi < q.length) return null;
  // Prefer tighter and shorter matches.
  const spread = indices[indices.length - 1] - indices[0];
  score -= spread * 0.15 + candidate.length * 0.02;
  return { score, indices };
}

export function fuzzyFilter<T>(query: string, items: T[], text: (item: T) => string): T[] {
  if (!query.trim()) return items;
  return items
    .map((item) => ({ item, match: fuzzyMatch(query, text(item)) }))
    .filter((r): r is { item: T; match: FuzzyResult } => r.match !== null)
    .sort((a, b) => b.match.score - a.match.score)
    .map((r) => r.item);
}

/** Splits text into plain and highlighted runs for rendering matched indices. */
export function highlightRuns(text: string, indices: number[]): { text: string; hit: boolean }[] {
  const set = new Set(indices);
  const runs: { text: string; hit: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const hit = set.has(i);
    const last = runs[runs.length - 1];
    if (last && last.hit === hit) last.text += text[i];
    else runs.push({ text: text[i], hit });
  }
  return runs;
}
