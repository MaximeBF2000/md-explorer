import { Node } from "@tiptap/core";
import { displaySrc } from "./localImage";
import { escapeAttribute } from "@/lib/markdown/html";
import { applyWidth, attachResizeHandle } from "./resizeHandle";

export interface VideoOptions {
  /** Folder of the markdown file, for resolving relative video paths. */
  baseDir: string;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    video: {
      /** Inserts a video block. */
      setVideo: (attrs: { src: string }) => ReturnType;
    };
  }
}

/** A video block, saved in markdown as `<video src="…" controls></video>`. */
export const Video = Node.create<VideoOptions>({
  name: "video",
  group: "block",
  atom: true,
  draggable: true,

  addOptions() {
    return { baseDir: "/" };
  },

  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: (el) => el.getAttribute("src") ?? el.querySelector("source")?.getAttribute("src") ?? null,
      },
      width: {
        default: null,
        parseHTML: (el) => Number(el.getAttribute("width")) || null,
      },
    };
  },

  parseHTML() {
    return [{ tag: "video" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["video", { src: HTMLAttributes.src, width: HTMLAttributes.width, controls: "true" }];
  },

  renderMarkdown: (node) => {
    const width = Number(node.attrs?.width) || 0;
    return `<video src="${escapeAttribute(String(node.attrs?.src ?? ""))}" controls${width ? ` width="${Math.round(width)}"` : ""}></video>`;
  },

  addCommands() {
    return {
      setVideo:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
    };
  },

  addNodeView() {
    const baseDir = this.options.baseDir;
    return ({ node: initialNode, getPos, editor }) => {
      let node = initialNode;
      const wrapper = document.createElement("div");
      wrapper.className = "md-video";
      wrapper.contentEditable = "false";
      const video = document.createElement("video");
      video.controls = true;
      video.preload = "metadata";
      wrapper.append(video);
      const handle = attachResizeHandle({ wrapper, media: video, editor, getPos, getNode: () => node });
      const apply = (attrs: Record<string, unknown>, previous?: Record<string, unknown>) => {
        if (attrs.src !== previous?.src) video.src = displaySrc(String(attrs.src ?? ""), baseDir);
        applyWidth(wrapper, video, attrs.width);
      };
      apply(node.attrs);
      return {
        dom: wrapper,
        update(updated) {
          if (updated.type.name !== node.type.name) return false;
          apply(updated.attrs, node.attrs);
          node = updated;
          return true;
        },
        selectNode: () => wrapper.classList.add("ProseMirror-selectednode"),
        deselectNode: () => wrapper.classList.remove("ProseMirror-selectednode"),
        // The video's own controls and the resize handle handle their events.
        stopEvent: (event) => event.target === video || event.target === handle,
        ignoreMutation: () => true,
      };
    };
  },
});
