import type { Editor } from "@tiptap/core";
import type { Node as PmNode } from "@tiptap/pm/model";

const MIN_WIDTH = 48;

interface ResizeOptions {
  /** The node view's outer element; gets `is-sized` / `is-resizing` classes. */
  wrapper: HTMLElement;
  /** The element whose width changes (its height follows, keeping the aspect ratio). */
  media: HTMLElement;
  editor: Editor;
  getPos: (() => number | undefined) | boolean;
  /** The node as it is now (node views receive updates). */
  getNode: () => PmNode;
}

/** Shows a stored width (0 or missing = natural size, within the default cap). */
export function applyWidth(wrapper: HTMLElement, media: HTMLElement, width: unknown) {
  const px = Number(width) || 0;
  media.style.width = px ? `${px}px` : "";
  wrapper.classList.toggle("is-sized", px > 0);
}

/**
 * Adds a drag handle on the right edge of an image or video. Dragging resizes it live;
 * on release the width is saved in the node's `width` attribute.
 */
export function attachResizeHandle({ wrapper, media, editor, getPos, getNode }: ResizeOptions): HTMLElement {
  const handle = document.createElement("span");
  handle.className = "md-media-handle";
  handle.title = "Drag to resize";
  handle.addEventListener("mousedown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startWidth = media.getBoundingClientRect().width;
    const maxWidth = wrapper.parentElement?.getBoundingClientRect().width ?? Infinity;
    let width = startWidth;
    wrapper.classList.add("is-resizing", "is-sized");
    const onMove = (e: MouseEvent) => {
      width = Math.max(MIN_WIDTH, Math.min(maxWidth, startWidth + (e.clientX - startX)));
      media.style.width = `${width}px`;
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      wrapper.classList.remove("is-resizing");
      const pos = typeof getPos === "function" ? getPos() : undefined;
      if (pos === undefined || !editor.isEditable) return;
      const { tr } = editor.view.state;
      editor.view.dispatch(tr.setNodeMarkup(pos, undefined, { ...getNode().attrs, width: Math.round(width) }));
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  });
  wrapper.append(handle);
  return handle;
}
