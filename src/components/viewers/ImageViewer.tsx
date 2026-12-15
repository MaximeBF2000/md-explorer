import { useState } from "react";
import clsx from "clsx";
import { assetUrl } from "@/lib/tauri/fs";

export function ImageViewer({ path }: { path: string }) {
  const [actualSize, setActualSize] = useState(false);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative flex h-full flex-col">
      <div
        className={clsx(
          "flex flex-1 overflow-auto p-8",
          actualSize ? "items-start justify-start" : "items-center justify-center",
        )}
      >
        {failed ? (
          <p className="m-auto text-muted">This image cannot be displayed.</p>
        ) : (
          <img
            src={assetUrl(path)}
            alt=""
            draggable={false}
            onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            onError={() => setFailed(true)}
            onClick={() => setActualSize((v) => !v)}
            className={clsx(
              "checkerboard rounded-sm shadow-sm",
              actualSize ? "max-w-none cursor-zoom-out" : "max-h-full max-w-full cursor-zoom-in object-contain",
            )}
          />
        )}
      </div>
      {size && (
        <div className="pointer-events-none absolute bottom-3 right-4 rounded-md bg-elevated/90 px-2 py-0.5 text-[11px] text-muted shadow-pop">
          {size.w} × {size.h}
        </div>
      )}
    </div>
  );
}
