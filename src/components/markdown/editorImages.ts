import type { Editor } from "@tiptap/core";
import { fs } from "@/lib/tauri/fs";
import { join } from "@/lib/path";
import { useUi } from "@/store/ui";

const EXTENSIONS: Record<string, string> = {
  "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp", "image/svg+xml": "svg", "image/avif": "avif",
};

/**
 * Saves pasted or dropped images into an "assets" folder next to the note and
 * inserts a relative link, so notes stay portable.
 */
export async function insertImageFiles(editor: Editor, files: File[], baseDir: string, position?: number) {
  for (const file of files) {
    const ext = EXTENSIONS[file.type];
    if (!ext) continue;
    try {
      const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
      const base = file.name && !/^image\.\w+$/.test(file.name) ? file.name.replace(/\.[^.]+$/, "") : `image-${stamp}`;
      const name = `${base.replace(/[^\w.-]+/g, "-")}.${ext}`;
      const path = await fs.createFile(join(baseDir, "assets", name));
      await fs.writeBinary(path, new Uint8Array(await file.arrayBuffer()));
      const src = encodeURI(path);
      const chain = editor.chain().focus();
      if (position !== undefined) chain.insertContentAt(position, { type: "image", attrs: { src, alt: base } });
      else chain.setImage({ src, alt: base });
      chain.run();
    } catch (e) {
      useUi.getState().toast(`Could not add the image: ${String(e)}`, "error");
    }
  }
}
