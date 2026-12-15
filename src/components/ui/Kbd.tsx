export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded border border-line bg-inset px-1 font-sans text-[10.5px] font-medium text-muted">
      {children}
    </kbd>
  );
}
