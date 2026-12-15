import clsx from "clsx";
import { CheckCircle2, AlertCircle, Info } from "lucide-react";
import { useUi } from "@/store/ui";

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  const dismiss = useUi((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed bottom-10 left-1/2 z-[200] flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          onClick={() => dismiss(toast.id)}
          className="animate-pop pointer-events-auto flex max-w-[480px] items-center gap-2 rounded-lg bg-elevated px-3 py-2 text-[12.5px] shadow-pop"
        >
          {toast.tone === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-danger" />
          ) : toast.tone === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-muted" />
          )}
          <span className={clsx("text-left", toast.tone === "error" ? "text-fg" : "text-fg")}>{toast.message}</span>
        </button>
      ))}
    </div>
  );
}
