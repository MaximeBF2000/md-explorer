import clsx from "clsx";

export function Row({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-line py-3 last:border-0">
      <div className="min-w-0">
        <div className="text-[13px] text-fg">{label}</div>
        {hint && <div className="mt-0.5 text-[11.5px] leading-snug text-muted">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function Toggle({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={clsx("relative block h-[20px] w-[34px] shrink-0 rounded-full p-0 transition-colors", checked ? "bg-accent" : "bg-line-strong")}
    >
      <span
        className={clsx(
          "absolute left-0 top-[2px] h-4 w-4 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-[16px]" : "translate-x-[2px]",
        )}
      />
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-md bg-inset p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          onClick={() => onChange(option.value)}
          className={clsx(
            "h-6 rounded-[5px] px-2.5 text-[12px]",
            value === option.value ? "bg-elevated text-fg shadow-sm" : "text-muted hover:text-fg",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function TextField(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      spellCheck={false}
      {...props}
      className={clsx(
        "h-7 rounded-md border border-line-strong bg-bg px-2 text-[12.5px] text-fg outline-none focus:border-accent",
        props.className,
      )}
    />
  );
}

export function Status({ ok, children }: { ok: boolean | null; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 text-[11.5px] text-muted">
      <span className={clsx("h-1.5 w-1.5 rounded-full", ok === null ? "bg-faint" : ok ? "bg-emerald-500" : "bg-amber-500")} />
      {children}
    </span>
  );
}
