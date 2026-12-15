import { useTabs } from "@/store/tabs";
import { documentRegistry } from "@/lib/documents";

/** Saves any pending edit, then closes the tab. */
export async function closeTab(path: string) {
  await documentRegistry.flush(path);
  useTabs.getState().close(path);
}
