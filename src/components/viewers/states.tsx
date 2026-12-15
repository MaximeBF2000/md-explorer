import { AlertTriangle } from "lucide-react";

export function LoadingState() {
  return <div className="h-full animate-fade" />;
}

export function ErrorState({ message }: { message?: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 text-muted">
      <AlertTriangle className="h-6 w-6" strokeWidth={1.5} />
      <p className="max-w-md text-center text-[13px]">{message ?? "This file could not be opened."}</p>
    </div>
  );
}
