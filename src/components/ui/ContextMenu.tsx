import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { create } from "zustand";

export type MenuItem =
  | { type?: "item"; label: string; icon?: React.ReactNode; shortcut?: string; danger?: boolean; disabled?: boolean; onSelect: () => void }
  | { type: "separator" };

interface MenuState {
  menu: { x: number; y: number; items: MenuItem[] } | null;
  show: (x: number, y: number, items: MenuItem[]) => void;
  hide: () => void;
}

const useContextMenuStore = create<MenuState>((set) => ({
  menu: null,
  show: (x, y, items) => set({ menu: { x, y, items } }),
  hide: () => set({ menu: null }),
}));

/** Opens a context menu at the mouse position. */
export function showContextMenu(event: React.MouseEvent | MouseEvent, items: MenuItem[]) {
  event.preventDefault();
  event.stopPropagation();
  useContextMenuStore.getState().show(event.clientX, event.clientY, items);
}

/** Opens a menu at a given point, e.g. under a button. */
export function showMenuAt(x: number, y: number, items: MenuItem[]) {
  useContextMenuStore.getState().show(x, y, items);
}

/** Mounted once at the root of the app. */
export function ContextMenuHost() {
  const menu = useContextMenuStore((s) => s.menu);
  const hide = useContextMenuStore((s) => s.hide);
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [hover, setHover] = useState(-1);

  useLayoutEffect(() => {
    if (!menu || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setPosition({
      x: Math.min(menu.x, window.innerWidth - rect.width - 8),
      y: Math.min(menu.y, window.innerHeight - rect.height - 8),
    });
    setHover(-1);
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (ref.current && e.target instanceof Node && ref.current.contains(e.target)) return;
      hide();
    };
    const onKey = (e: KeyboardEvent) => {
      const selectable = menu.items.map((item, i) => ({ item, i })).filter(({ item }) => item.type !== "separator" && !item.disabled);
      if (e.key === "Escape") hide();
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const current = selectable.findIndex(({ i }) => i === hover);
        const next = e.key === "ArrowDown" ? current + 1 : current - 1;
        setHover(selectable[(next + selectable.length) % selectable.length]?.i ?? -1);
      } else if (e.key === "Enter" && hover >= 0) {
        e.preventDefault();
        const item = menu.items[hover];
        if (item.type !== "separator") {
          hide();
          item.onSelect();
        }
      }
    };
    window.addEventListener("mousedown", close, true);
    window.addEventListener("blur", hide);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("mousedown", close, true);
      window.removeEventListener("blur", hide);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [menu, hide, hover]);

  if (!menu) return null;
  return createPortal(
    <div
      ref={ref}
      className="animate-pop fixed z-[100] min-w-[200px] rounded-lg bg-elevated p-1 text-[13px] shadow-pop"
      style={{ left: position.x, top: position.y }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {menu.items.map((item, i) =>
        item.type === "separator" ? (
          <div key={i} className="mx-2 my-1 h-px bg-line" />
        ) : (
          <button
            key={i}
            disabled={item.disabled}
            onMouseEnter={() => setHover(i)}
            onClick={() => {
              hide();
              item.onSelect();
            }}
            className={clsx(
              "flex h-7 w-full items-center gap-2 rounded-md px-2 text-left disabled:opacity-40",
              hover === i && "bg-hover",
              item.danger ? "text-danger" : "text-fg",
            )}
          >
            <span className="flex w-4 justify-center text-muted [&>svg]:h-[15px] [&>svg]:w-[15px]">{item.icon}</span>
            <span className="flex-1 truncate">{item.label}</span>
            {item.shortcut && <span className="text-[11px] text-faint">{item.shortcut}</span>}
          </button>
        ),
      )}
    </div>,
    document.body,
  );
}
