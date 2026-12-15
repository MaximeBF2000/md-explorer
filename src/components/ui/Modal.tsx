import { useEffect } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  /** Vertical placement: centered dialogs or palette-style near the top. */
  position?: "center" | "top";
}

export function Modal({ open, onClose, children, className, position = "center" }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div
      className={clsx(
        "animate-fade fixed inset-0 z-50 flex justify-center bg-black/20 dark:bg-black/40",
        position === "center" ? "items-center" : "items-start pt-[12vh]",
      )}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={clsx("animate-pop overflow-hidden rounded-xl bg-elevated shadow-pop", className)}>{children}</div>
    </div>,
    document.body,
  );
}
