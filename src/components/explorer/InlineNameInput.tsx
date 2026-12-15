import { useEffect, useRef, useState } from "react";

interface InlineNameInputProps {
  initial: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
  /** Select only the name, not the extension, like Finder. */
  selectStem?: boolean;
}

export function InlineNameInput({ initial, onSubmit, onCancel, selectStem = true }: InlineNameInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initial);
  const done = useRef(false);

  useEffect(() => {
    const input = ref.current;
    if (!input) return;
    input.focus();
    const dot = initial.lastIndexOf(".");
    input.setSelectionRange(0, selectStem && dot > 0 ? dot : initial.length);
  }, [initial, selectStem]);

  const finish = (submit: boolean) => {
    if (done.current) return;
    done.current = true;
    if (submit && value.trim()) onSubmit(value);
    else onCancel();
  };

  return (
    <input
      ref={ref}
      value={value}
      spellCheck={false}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => finish(true)}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") finish(true);
        if (e.key === "Escape") finish(false);
      }}
      className="h-[22px] min-w-0 flex-1 rounded-[4px] border border-accent bg-bg px-1 text-[13px] text-fg outline-none"
    />
  );
}
