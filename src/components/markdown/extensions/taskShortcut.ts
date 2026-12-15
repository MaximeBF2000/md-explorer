import { Extension, InputRule } from "@tiptap/core";

/**
 * Notion-style to-do shortcuts: "[] ", "[ ] " or "[x] " at the start of a line (or of a
 * bullet) turns it into a to-do item.
 */
export const TaskShortcut = Extension.create({
  name: "taskShortcut",
  addInputRules() {
    return [
      new InputRule({
        find: /^\s*\[([ xX]?)\]\s$/,
        handler: ({ range, match, chain }) => {
          const checked = match[1].toLowerCase() === "x";
          chain()
            .deleteRange(range)
            .command(({ editor, commands }) => (editor.isActive("taskList") ? true : commands.toggleTaskList()))
            .updateAttributes("taskItem", { checked })
            .run();
        },
      }),
    ];
  },
});
