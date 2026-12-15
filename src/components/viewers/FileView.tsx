import { useState } from "react";
import { fileKind } from "@/lib/fileKinds";
import { ImageViewer } from "./ImageViewer";
import { MediaViewer } from "./MediaViewer";
import { PdfViewer } from "./PdfViewer";
import { BinaryViewer } from "./BinaryViewer";
import { TextFileView } from "./TextFileView";
import { MarkdownView } from "@/components/markdown/MarkdownView";
import { CsvView } from "@/components/csv/CsvView";

/** Picks the right viewer for a file. */
export function FileView({ path, active }: { path: string; active: boolean }) {
  const [forceText, setForceText] = useState(false);
  const kind = forceText ? "code" : fileKind(path);
  switch (kind) {
    case "markdown":
      return <MarkdownView path={path} active={active} />;
    case "csv":
      return <CsvView path={path} active={active} />;
    case "image":
      return <ImageViewer path={path} />;
    case "video":
    case "audio":
      return <MediaViewer path={path} kind={kind} />;
    case "pdf":
      return <PdfViewer path={path} />;
    case "binary":
      return <BinaryViewer path={path} onOpenAsText={() => setForceText(true)} />;
    default:
      return <TextFileView path={path} active={active} />;
  }
}
