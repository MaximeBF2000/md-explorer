/**
 * App commands: one registry used by the menu bar, keyboard shortcuts and the
 * command mode of the search palette (type ">").
 */

export interface Command {
  id: string;
  title: string;
  /** Display form, e.g. "⌘K". */
  shortcut?: string;
  /** Hidden from the palette (still runnable from the menu). */
  hidden?: boolean;
  run: () => void;
}

const registry = new Map<string, Command>();

export function registerCommands(commands: Command[]): () => void {
  for (const command of commands) registry.set(command.id, command);
  return () => {
    for (const command of commands) {
      if (registry.get(command.id) === command) registry.delete(command.id);
    }
  };
}

export function runCommand(id: string): boolean {
  const command = registry.get(id);
  if (!command) return false;
  command.run();
  return true;
}

export function listCommands(): Command[] {
  return [...registry.values()].filter((c) => !c.hidden);
}
