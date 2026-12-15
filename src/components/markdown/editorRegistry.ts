import type { Editor } from "@tiptap/core";

/** Rich editors by file path, for commands that act on the active note. */
const editors = new Map<string, Editor>();

export const editorRegistry = {
  register(path: string, editor: Editor) {
    editors.set(path, editor);
    return () => {
      if (editors.get(path) === editor) editors.delete(path);
    };
  },
  get: (path: string | null) => (path ? editors.get(path) : undefined),
};
