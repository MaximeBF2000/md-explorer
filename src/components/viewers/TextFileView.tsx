import { useDocument } from "@/hooks/useDocument";
import { CodeEditor } from "./CodeEditor";
import { LoadingState, ErrorState } from "./states";

/** Any text or code file, edited with syntax highlighting. */
export function TextFileView({ path, active }: { path: string; active: boolean }) {
  const doc = useDocument(path);
  if (doc.status === "loading") return <LoadingState />;
  if (doc.status === "error") return <ErrorState message={doc.error} />;
  return <CodeEditor path={path} text={doc.text} version={doc.version} onChange={doc.markDirty} active={active} />;
}
