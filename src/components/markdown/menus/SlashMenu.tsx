import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { computePosition, flip, offset, shift } from "@floating-ui/dom";
import { useSlashMenu } from "./slashMenuStore";

export function SlashMenu() {
  const props = useSlashMenu((s) => s.props);
  const index = useSlashMenu((s) => s.index);
  const select = useSlashMenu((s) => s.select);
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);

  useLayoutEffect(() => {
    const rect = props?.clientRect?.();
    if (!rect || !ref.current) return;
    const virtual = { getBoundingClientRect: () => rect };
    void computePosition(virtual, ref.current, {
      placement: "bottom-start",
      strategy: "fixed",
      middleware: [offset(6), flip({ padding: 8 }), shift({ padding: 8 })],
    }).then(({ x, y }) => setPosition({ x, y }));
  }, [props]);

  useEffect(() => {
    ref.current?.querySelector(`[data-index="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  if (!props) return null;
  const items = props.items;
  let lastGroup = "";

  return createPortal(
    <div
      ref={ref}
      className="animate-pop fixed z-50 max-h-[340px] w-[290px] overflow-y-auto rounded-xl bg-elevated p-1.5 shadow-pop"
      style={{ left: position?.x ?? -9999, top: position?.y ?? -9999 }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {items.length === 0 ? (
        <div className="px-2 py-2 text-[12.5px] text-muted">No results</div>
      ) : (
        items.map((item, i) => {
          // Group headers only make sense in the unfiltered list.
          const header = !props.query && item.group !== lastGroup ? item.group : null;
          lastGroup = item.group;
          return (
            <div key={item.id}>
              {header && <div className="px-2 pb-1 pt-2 text-[11px] font-medium text-faint first:pt-1">{header}</div>}
              <button
                data-index={i}
                onMouseEnter={() => useSlashMenu.setState({ index: i })}
                onClick={() => select(i)}
                className={clsx("flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left", i === index && "bg-hover")}
              >
                <span
                  className={clsx(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-bg",
                    item.group === "AI" ? "text-violet-500" : "text-muted",
                  )}
                >
                  {item.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] text-fg">{item.title}</span>
                  <span className="block truncate text-[11.5px] text-muted">{item.description}</span>
                </span>
              </button>
            </div>
          );
        })
      )}
    </div>,
    document.body,
  );
}
