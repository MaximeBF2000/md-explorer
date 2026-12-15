import {
  File, FileText, FileCode2, FileImage, FileVideo, FileAudio, FileSpreadsheet, FileJson,
  FileArchive, Folder, FolderOpen, BookOpen, Settings2, FileType2,
} from "lucide-react";
import clsx from "clsx";
import { extname, basename } from "@/lib/path";
import { fileKind } from "@/lib/fileKinds";

interface FileIconProps {
  path: string;
  isDir?: boolean;
  open?: boolean;
  className?: string;
}

export function FileIcon({ path, isDir, open, className }: FileIconProps) {
  const cls = clsx("h-[15px] w-[15px] shrink-0", className);
  if (isDir) {
    return open ? <FolderOpen className={clsx(cls, "text-muted")} /> : <Folder className={clsx(cls, "text-muted")} />;
  }
  const ext = extname(path);
  const name = basename(path).toLowerCase();
  if (name.startsWith(".") || ["toml", "yaml", "yml", "ini", "env", "lock"].includes(ext)) {
    return <Settings2 className={clsx(cls, "text-faint")} />;
  }
  switch (fileKind(path)) {
    case "markdown":
      return name === "readme.md" ? <BookOpen className={clsx(cls, "text-sky-500")} /> : <FileText className={clsx(cls, "text-sky-500/90")} />;
    case "csv":
      return <FileSpreadsheet className={clsx(cls, "text-emerald-500")} />;
    case "image":
      return <FileImage className={clsx(cls, "text-violet-500")} />;
    case "video":
      return <FileVideo className={clsx(cls, "text-rose-500")} />;
    case "audio":
      return <FileAudio className={clsx(cls, "text-amber-500")} />;
    case "pdf":
      return <FileType2 className={clsx(cls, "text-red-500")} />;
    case "binary":
      return ["zip", "gz", "tar", "rar", "7z"].includes(ext) ? <FileArchive className={clsx(cls, "text-faint")} /> : <File className={clsx(cls, "text-faint")} />;
    default:
      if (ext === "json") return <FileJson className={clsx(cls, "text-amber-500")} />;
      if (["txt", "log", ""].includes(ext)) return <FileText className={clsx(cls, "text-faint")} />;
      return <FileCode2 className={clsx(cls, "text-orange-400")} />;
  }
}
