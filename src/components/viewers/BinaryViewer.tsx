import { useEffect, useState } from "react";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { fs, type FileEntry } from "@/lib/tauri/fs";
import { basename } from "@/lib/path";
import { formatBytes, formatDate } from "@/lib/format";
import { openWithDefaultApp, revealInFinder } from "@/actions/files";

export function BinaryViewer({ path, onOpenAsText }: { path: string; onOpenAsText: () => void }) {
  const [info, setInfo] = useState<FileEntry | null>(null);
  useEffect(() => {
    fs.stat(path).then(setInfo).catch(() => setInfo(null));
  }, [path]);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <FileQuestion className="h-12 w-12 text-faint" strokeWidth={1.2} />
      <div>
        <p className="text-[15px] font-medium">{basename(path)}</p>
        {info && (
          <p className="mt-1 text-[12px] text-muted">
            {formatBytes(info.size)} · Modified {formatDate(info.modified)}
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <Button onClick={() => openWithDefaultApp(path)}>Open with Default App</Button>
        <Button variant="ghost" onClick={() => revealInFinder(path)}>Reveal in Finder</Button>
        <Button variant="ghost" onClick={onOpenAsText}>Open as Text</Button>
      </div>
    </div>
  );
}
