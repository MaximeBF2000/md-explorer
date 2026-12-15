import type { Extensions } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import { Table, TableCell, TableHeader, TableRow, renderTableToMarkdown } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import Highlight from "@tiptap/extension-highlight";
import { CodeBlockLowlight } from "@tiptap/extension-code-block-lowlight";
import { createLowlight, common } from "lowlight";
import { LocalImage } from "./localImage";
import { Video } from "./video";
import { FindHighlight } from "./findHighlight";
import { MarkdownPaste } from "./markdownPaste";
import { SlashCommand } from "./slashCommand";
import { TaskShortcut } from "./taskShortcut";
import { AiHighlight } from "./aiHighlight";
import type { SlashContext } from "./slashItems";
import { installSmartEscaping } from "@/lib/markdown/escaping";

installSmartEscaping();

const lowlight = createLowlight(common);

/** Everything the rich markdown editor supports. Each node also knows its markdown form. */
export function buildExtensions(context: SlashContext): Extensions {
  return [
    StarterKit.configure({
      codeBlock: false,
      underline: false,
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      link: { openOnClick: false, autolink: true, linkOnPaste: true, defaultProtocol: "https", HTMLAttributes: { rel: null, target: null } },
    }),
    Markdown.configure({ indentation: { style: "space", size: 2 }, markedOptions: { gfm: true } }),
    TaskList,
    TaskItem.configure({ nested: true }),
    TaskShortcut,
    // The stock serializer wraps tables in extra newlines, which doubles the blank line
    // after lists on every save.
    Table.extend({
      renderMarkdown: (node, h) => renderTableToMarkdown(node, h).trim(),
    }).configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    Highlight,
    CodeBlockLowlight.configure({ lowlight, defaultLanguage: null }),
    LocalImage.configure({ baseDir: context.baseDir }),
    Video.configure({ baseDir: context.baseDir }),
    Placeholder.configure({
      placeholder: ({ node, pos }) => {
        if (node.type.name === "heading") return `Heading ${node.attrs.level}`;
        return pos === 0 ? "Start writing, or press “/” for commands…" : "Type “/” for commands";
      },
      showOnlyCurrent: true,
      includeChildren: false,
    }),
    FindHighlight,
    AiHighlight,
    MarkdownPaste,
    SlashCommand.configure({ context }),
  ];
}
