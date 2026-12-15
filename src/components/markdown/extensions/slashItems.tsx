import type { Editor, Range } from "@tiptap/core";
import {
  Text, Heading1, Heading2, Heading3, List, ListOrdered, ListTodo, Quote, Code2, Table, Minus,
  ImageIcon, Sparkles, Mic, CalendarDays, PenLine, Highlighter, Film, Link2,
} from "lucide-react";
import { pickFile } from "@/lib/tauri/app";
import { openAiPanel } from "../ai/aiStore";
import { startDictation } from "@/components/dictation/dictationStore";
import { useLinkPrompt } from "../menus/LinkPrompt";

export interface SlashItem {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  keywords: string[];
  group: "Basic blocks" | "Insert" | "AI";
  run: (editor: Editor, range: Range, context: SlashContext) => void;
}

export interface SlashContext {
  path: string;
  baseDir: string;
}

const icon = (Icon: typeof Text) => <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} />;

export const SLASH_ITEMS: SlashItem[] = [
  {
    id: "text", title: "Text", description: "Plain paragraph", icon: icon(Text), keywords: ["paragraph", "p"], group: "Basic blocks",
    run: (e, r) => e.chain().focus().deleteRange(r).setParagraph().run(),
  },
  {
    id: "h1", title: "Heading 1", description: "Big section title", icon: icon(Heading1), keywords: ["title", "#"], group: "Basic blocks",
    run: (e, r) => e.chain().focus().deleteRange(r).setNode("heading", { level: 1 }).run(),
  },
  {
    id: "h2", title: "Heading 2", description: "Medium section title", icon: icon(Heading2), keywords: ["subtitle", "##"], group: "Basic blocks",
    run: (e, r) => e.chain().focus().deleteRange(r).setNode("heading", { level: 2 }).run(),
  },
  {
    id: "h3", title: "Heading 3", description: "Small section title", icon: icon(Heading3), keywords: ["###"], group: "Basic blocks",
    run: (e, r) => e.chain().focus().deleteRange(r).setNode("heading", { level: 3 }).run(),
  },
  {
    id: "bullet", title: "Bulleted list", description: "A simple list", icon: icon(List), keywords: ["ul", "unordered", "-"], group: "Basic blocks",
    run: (e, r) => e.chain().focus().deleteRange(r).toggleBulletList().run(),
  },
  {
    id: "numbered", title: "Numbered list", description: "A list with numbers", icon: icon(ListOrdered), keywords: ["ol", "ordered", "1."], group: "Basic blocks",
    run: (e, r) => e.chain().focus().deleteRange(r).toggleOrderedList().run(),
  },
  {
    id: "todo", title: "To-do list", description: "Track tasks with checkboxes", icon: icon(ListTodo), keywords: ["task", "checkbox", "check", "[]"], group: "Basic blocks",
    run: (e, r) => e.chain().focus().deleteRange(r).toggleTaskList().run(),
  },
  {
    id: "quote", title: "Quote", description: "Capture a quotation", icon: icon(Quote), keywords: ["blockquote", ">"], group: "Basic blocks",
    run: (e, r) => e.chain().focus().deleteRange(r).toggleBlockquote().run(),
  },
  {
    id: "code", title: "Code block", description: "Code with syntax highlighting", icon: icon(Code2), keywords: ["snippet", "```", "pre"], group: "Basic blocks",
    run: (e, r) => e.chain().focus().deleteRange(r).toggleCodeBlock().run(),
  },
  {
    id: "table", title: "Table", description: "Rows and columns", icon: icon(Table), keywords: ["grid", "columns"], group: "Insert",
    run: (e, r) => e.chain().focus().deleteRange(r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
  {
    id: "divider", title: "Divider", description: "Separate sections", icon: icon(Minus), keywords: ["hr", "line", "separator", "---"], group: "Insert",
    run: (e, r) => e.chain().focus().deleteRange(r).setHorizontalRule().run(),
  },
  {
    id: "image", title: "Image", description: "Insert an image file", icon: icon(ImageIcon), keywords: ["picture", "photo", "img"], group: "Insert",
    run: (e, r) => {
      e.chain().focus().deleteRange(r).run();
      void pickFile([{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp", "svg", "avif"] }]).then((file) => {
        if (!file) return;
        e.chain().focus().setImage({ src: encodeURI(file), alt: "" }).run();
      });
    },
  },
  {
    id: "video", title: "Video", description: "Insert a video file", icon: icon(Film), keywords: ["movie", "mp4", "clip"], group: "Insert",
    run: (e, r) => {
      e.chain().focus().deleteRange(r).run();
      void pickFile([{ name: "Videos", extensions: ["mp4", "mov", "m4v", "webm", "ogv"] }]).then((file) => {
        if (!file) return;
        e.chain().focus().setVideo({ src: encodeURI(file) }).run();
      });
    },
  },
  {
    id: "link", title: "Link", description: "Web page or file", icon: icon(Link2), keywords: ["url", "href", "file", "path"], group: "Insert",
    run: (e, r, ctx) => {
      e.chain().focus().deleteRange(r).run();
      useLinkPrompt.getState().open(e, ctx.baseDir);
    },
  },
  {
    id: "highlight", title: "Highlight", description: "Mark important text", icon: icon(Highlighter), keywords: ["mark", "=="], group: "Insert",
    run: (e, r) => e.chain().focus().deleteRange(r).toggleHighlight().run(),
  },
  {
    id: "date", title: "Today's date", description: new Date().toISOString().slice(0, 10), icon: icon(CalendarDays), keywords: ["now", "today", "time"], group: "Insert",
    run: (e, r) => e.chain().focus().deleteRange(r).insertContent(new Date().toISOString().slice(0, 10) + " ").run(),
  },
  {
    id: "ai", title: "Ask AI", description: "Write anything with AI", icon: icon(Sparkles), keywords: ["ai", "generate", "write", "llm", "ollama"], group: "AI",
    run: (e, r) => {
      e.chain().focus().deleteRange(r).run();
      openAiPanel(e, "write");
    },
  },
  {
    id: "continue", title: "Continue writing", description: "Let AI pick up where you left off", icon: icon(PenLine), keywords: ["ai", "continue", "complete"], group: "AI",
    run: (e, r) => {
      e.chain().focus().deleteRange(r).run();
      openAiPanel(e, "write", "Continue writing from the cursor, matching the style and topic of the document.");
    },
  },
  {
    id: "dictate", title: "Dictate", description: "Speak and transcribe locally", icon: icon(Mic), keywords: ["voice", "speech", "transcribe", "record", "mic"], group: "AI",
    run: (e, r, ctx) => {
      e.chain().focus().deleteRange(r).run();
      void startDictation(ctx.path);
    },
  },
];
