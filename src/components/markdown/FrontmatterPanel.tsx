import { useState } from "react";
import { ChevronRight, Tags } from "lucide-react";
import clsx from "clsx";

interface FrontmatterPanelProps {
  value: string;
  onChange: (value: string) => void;
}

/** Shows YAML front matter as a quiet, collapsible "Properties" block above the note. */
export function FrontmatterPanel({ value: initial, onChange }: FrontmatterPanelProps) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(initial);
  const lines = value.split("\n").filter((l) => l.trim());
  const summary = lines
    .slice(0, 3)
    .map((l) => l.split(":")[0].trim())
    .join(", ");

  return (
    <div className="mb-6 rounded-lg border border-line text-[12.5px]">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-muted hover:text-fg"
      >
        <ChevronRight className={clsx("h-3.5 w-3.5 transition-transform", open && "rotate-90")} />
        <Tags className="h-3.5 w-3.5" />
        <span className="font-medium">Properties</span>
        {!open && <span className="truncate text-faint">{summary}</span>}
      </button>
      {open && (
        <textarea
          value={value}
          spellCheck={false}
          rows={Math.max(2, lines.length + 1)}
          onChange={(e) => {
            setValue(e.target.value);
            onChange(e.target.value);
          }}
          className="block w-full resize-none border-t border-line bg-transparent px-3 py-2 font-mono text-[12px] leading-relaxed text-fg outline-none"
        />
      )}
    </div>
  );
}
