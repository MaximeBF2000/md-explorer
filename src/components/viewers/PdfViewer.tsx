import { assetUrl } from "@/lib/tauri/fs";

export function PdfViewer({ path }: { path: string }) {
  return <iframe title={path} src={assetUrl(path)} className="h-full w-full border-0 bg-inset" />;
}
