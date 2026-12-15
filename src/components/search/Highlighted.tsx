import { highlightRuns } from "@/lib/fuzzy";

/** Text with some characters emphasised (fuzzy-match hits). */
export function Highlighted({ text, indices, offset = 0 }: { text: string; indices: number[]; offset?: number }) {
  const local = indices.map((i) => i - offset).filter((i) => i >= 0 && i < text.length);
  return (
    <>
      {highlightRuns(text, local).map((run, i) =>
        run.hit ? (
          <span key={i} className="font-semibold text-accent">
            {run.text}
          </span>
        ) : (
          <span key={i}>{run.text}</span>
        ),
      )}
    </>
  );
}
