/** Pending saves of open documents, so "Save" and closing the window can flush them. */

type Flush = () => Promise<void>;
const flushers = new Map<string, Flush>();

export const documentRegistry = {
  register(path: string, flush: Flush) {
    flushers.set(path, flush);
    return () => {
      if (flushers.get(path) === flush) flushers.delete(path);
    };
  },
  flush: (path: string | null) => (path ? flushers.get(path)?.() ?? Promise.resolve() : Promise.resolve()),
  flushAll: () => Promise.all([...flushers.values()].map((f) => f())).then(() => undefined),
};
