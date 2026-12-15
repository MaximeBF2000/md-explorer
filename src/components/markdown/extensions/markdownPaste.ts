import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { looksLikeMarkdown } from "@/lib/markdown/render";

/** Pasting plain-text markdown (from a terminal, an LLM, a .md file) inserts formatted content. */
export const MarkdownPaste = Extension.create({
  name: "markdownPaste",
  addProseMirrorPlugins() {
    const editor = this.editor;
    return [
      new Plugin({
        key: new PluginKey("markdown-paste"),
        props: {
          handlePaste(view, event) {
            const data = event.clipboardData;
            if (!data || data.files.length > 0) return false;
            const text = data.getData("text/plain");
            const html = data.getData("text/html");
            const inCode = view.state.selection.$from.parent.type.spec.code;
            // Rich HTML (from a web page) pastes as usual; HTML from code editors is just styled text.
            const htmlIsCode = /<pre|monospace|white-space:\s*pre/i.test(html);
            if (!text || inCode || (html && !htmlIsCode) || !looksLikeMarkdown(text)) return false;
            editor.commands.insertContent(text, { contentType: "markdown" });
            return true;
          },
        },
      }),
    ];
  },
});
