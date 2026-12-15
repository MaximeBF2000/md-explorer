import { Music } from "lucide-react";
import { assetUrl } from "@/lib/tauri/fs";
import { basename } from "@/lib/path";

export function MediaViewer({ path, kind }: { path: string; kind: "video" | "audio" }) {
  if (kind === "video") {
    return (
      <div className="flex h-full items-center justify-center bg-black/[0.03] p-6 dark:bg-black/30">
        <video src={assetUrl(path)} controls className="max-h-full max-w-full rounded-lg shadow-pop" />
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6">
      <div className="flex h-28 w-28 items-center justify-center rounded-3xl bg-inset">
        <Music className="h-10 w-10 text-faint" />
      </div>
      <p className="text-[15px] font-medium">{basename(path)}</p>
      <audio src={assetUrl(path)} controls className="w-[420px]" />
    </div>
  );
}
