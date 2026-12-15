import { Extension } from "@tiptap/core";
import Suggestion from "@tiptap/suggestion";
import { PluginKey } from "@tiptap/pm/state";
import { fuzzyMatch } from "@/lib/fuzzy";
import { SLASH_ITEMS, type SlashContext, type SlashItem } from "./slashItems";
import { useSlashMenu } from "../menus/slashMenuStore";

export interface SlashCommandOptions {
  context: SlashContext;
}

export function filterSlashItems(query: string): SlashItem[] {
  if (!query) return SLASH_ITEMS;
  return SLASH_ITEMS.map((item) => {
    // A hit in the title counts more than a hit in a keyword.
    const titleScore = (fuzzyMatch(query, item.title)?.score ?? -Infinity) + 3;
    const keywordScores = item.keywords.map((text) => fuzzyMatch(query, text)?.score ?? -Infinity);
    return { item, score: Math.max(titleScore, ...keywordScores) };
  })
    .filter((r) => r.score > -Infinity)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item);
}

/** Typing "/" opens a menu of blocks and actions, like Notion. */
export const SlashCommand = Extension.create<SlashCommandOptions>({
  name: "slashCommand",
  addOptions() {
    return { context: { path: "", baseDir: "/" } };
  },
  addProseMirrorPlugins() {
    const context = this.options.context;
    return [
      Suggestion<SlashItem>({
        editor: this.editor,
        pluginKey: new PluginKey("slash-command"),
        char: "/",
        allowSpaces: false,
        startOfLine: false,
        allow: ({ state, range }) => {
          const $from = state.doc.resolve(range.from);
          if ($from.parent.type.spec.code) return false;
          // Only after whitespace or at the start of a block, so URLs and paths don't trigger it.
          const before = state.doc.textBetween(Math.max($from.start(), range.from - 1), range.from);
          return before === "" || /\s/.test(before);
        },
        items: ({ query }) => filterSlashItems(query),
        command: ({ editor, range, props }) => props.run(editor, range, context),
        render: () => ({
          onStart: (props) => useSlashMenu.getState().open(props),
          onUpdate: (props) => useSlashMenu.getState().update(props),
          onKeyDown: ({ event }) => useSlashMenu.getState().keyDown(event),
          onExit: () => useSlashMenu.getState().close(),
        }),
      }),
    ];
  },
});
