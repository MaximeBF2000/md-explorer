/**
 * Find-in-file: each viewer that supports searching registers a controller for its file;
 * the find bar drives the controller of the active tab.
 */

export interface FindResult {
  count: number;
  /** Index of the current match, or -1. */
  current: number;
  fuzzy: boolean;
}

export interface FindController {
  search: (query: string) => FindResult;
  next: () => FindResult;
  previous: () => FindResult;
  clear: () => void;
}

const controllers = new Map<string, FindController>();

export const findRegistry = {
  register(path: string, controller: FindController) {
    controllers.set(path, controller);
    return () => {
      if (controllers.get(path) === controller) controllers.delete(path);
    };
  },
  get: (path: string | null) => (path ? controllers.get(path) : undefined),
};

/** Steps through `count` matches, wrapping around. */
export function step(current: number, count: number, direction: 1 | -1): number {
  if (count === 0) return -1;
  if (current < 0) return direction === 1 ? 0 : count - 1;
  return (current + direction + count) % count;
}
