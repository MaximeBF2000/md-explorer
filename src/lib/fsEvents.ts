/** Lets open documents hear about changes to their file on disk. */

type Listener = (path: string) => void;
const listeners = new Set<Listener>();

export const fsEvents = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  emit(paths: string[]) {
    for (const path of paths) for (const listener of listeners) listener(path);
  },
};

/**
 * Contents we wrote ourselves, so the watcher's echo of our own save is ignored.
 */
const ownWrites = new Map<string, string>();

export const ownWriteLog = {
  record: (path: string, contents: string) => ownWrites.set(path, contents),
  isOwn: (path: string, contents: string) => ownWrites.get(path) === contents,
};
