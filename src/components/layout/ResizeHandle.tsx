import { useUi } from "@/store/ui";

/** Drag the sidebar's right edge to resize it. */
export function ResizeHandle() {
  return (
    <div
      onMouseDown={(e) => {
        e.preventDefault();
        const startX = e.clientX;
        const startWidth = useUi.getState().sidebarWidth;
        document.body.style.cursor = "col-resize";
        const onMove = (ev: MouseEvent) => useUi.getState().setSidebarWidth(startWidth + ev.clientX - startX);
        const onUp = () => {
          document.body.style.cursor = "";
          window.removeEventListener("mousemove", onMove);
          window.removeEventListener("mouseup", onUp);
        };
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
      }}
      onDoubleClick={() => useUi.getState().setSidebarWidth(260)}
      className="absolute -right-[3px] top-0 z-20 h-full w-[6px] cursor-col-resize transition-colors hover:bg-accent/30"
    />
  );
}
