import Image from "@tiptap/extension-image";
import { assetUrl } from "@/lib/tauri/fs";
import { resolve } from "@/lib/path";
import { escapeAttribute } from "@/lib/markdown/html";
import { applyWidth, attachResizeHandle } from "./resizeHandle";

export interface LocalImageOptions {
  /** Folder of the markdown file, for resolving relative image paths. */
  baseDir: string;
}

/** Shows relative image paths (./assets/pic.png) while keeping them unchanged in the markdown. */
export function displaySrc(src: string, baseDir: string): string {
  if (!src || /^(https?:|data:|blob:|asset:|tauri:)/i.test(src)) return src;
  let path = src;
  try {
    path = decodeURI(src);
  } catch {
    // Keep it as written.
  }
  if (path.startsWith("file://")) path = path.slice(7);
  return assetUrl(resolve(baseDir, path));
}

/**
 * Images in notes: shown at a modest default size, resizable from a handle on the right edge
 * (height follows, so the aspect ratio is kept). A resized image is saved as
 * `<img src="…" width="…">`, which other markdown tools understand too.
 */
export const LocalImage = Image.extend<LocalImageOptions & Record<string, unknown>>({
  addOptions() {
    return { ...this.parent?.(), baseDir: "/" } as LocalImageOptions & Record<string, unknown>;
  },

  renderMarkdown: (node) => {
    const { src = "", alt = "", title = "", width } = (node.attrs ?? {}) as Record<string, string | number | null>;
    if (width) {
      const titleAttr = title ? ` title="${escapeAttribute(String(title))}"` : "";
      return `<img src="${escapeAttribute(String(src ?? ""))}" alt="${escapeAttribute(String(alt ?? ""))}" width="${Math.round(Number(width))}"${titleAttr}>`;
    }
    return title ? `![${alt ?? ""}](${src ?? ""} "${title}")` : `![${alt ?? ""}](${src ?? ""})`;
  },

  addNodeView() {
    const baseDir = this.options.baseDir as string;
    return ({ node: initialNode, getPos, editor }) => {
      let node = initialNode;
      const wrapper = document.createElement("span");
      wrapper.className = "md-image";
      wrapper.contentEditable = "false";
      const img = document.createElement("img");
      img.draggable = false;
      wrapper.append(img);
      const handle = attachResizeHandle({ wrapper, media: img, editor, getPos, getNode: () => node });

      const apply = (attrs: Record<string, unknown>) => {
        img.src = displaySrc(String(attrs.src ?? ""), baseDir);
        img.alt = String(attrs.alt ?? "");
        img.title = attrs.title ? String(attrs.title) : "";
        applyWidth(wrapper, img, attrs.width);
      };
      apply(node.attrs);

      return {
        dom: wrapper,
        update(updated) {
          if (updated.type.name !== node.type.name) return false;
          node = updated;
          apply(updated.attrs);
          return true;
        },
        selectNode: () => wrapper.classList.add("ProseMirror-selectednode"),
        deselectNode: () => wrapper.classList.remove("ProseMirror-selectednode"),
        stopEvent: (event) => event.target === handle,
        ignoreMutation: () => true,
      };
    };
  },
}).configure({ inline: true, allowBase64: true });
