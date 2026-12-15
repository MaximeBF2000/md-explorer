import { Kbd } from "@/components/ui/Kbd";

const HINTS: [string, string][] = [
  ["Search files & notes", "⌘K"],
  ["New note", "⌘N"],
  ["Toggle sidebar", "⌘\\"],
  ["Dark mode", "⌘L"],
];

/** Shown when a folder is open but no file is. */
export function EmptyEditor() {
  return (
    <div className="flex h-full items-center justify-center pb-20">
      <div className="flex flex-col gap-2.5">
        {HINTS.map(([label, key]) => (
          <div key={label} className="flex w-[260px] items-center justify-between text-[12.5px] text-muted">
            <span>{label}</span>
            <Kbd>{key}</Kbd>
          </div>
        ))}
      </div>
    </div>
  );
}
