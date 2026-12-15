import { useEffect, useState } from "react";
import clsx from "clsx";
import { Palette, PenLine, Sparkles, Mic, Terminal, Keyboard, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useUi } from "@/store/ui";
import { AiSection, AppearanceSection, DictationSection, EditorSection, IntegrationSection, ShortcutsSection } from "./sections";

const SECTIONS = [
  { id: "appearance", label: "Appearance", icon: Palette, Component: AppearanceSection },
  { id: "editor", label: "Editor", icon: PenLine, Component: EditorSection },
  { id: "ai", label: "AI", icon: Sparkles, Component: AiSection },
  { id: "dictation", label: "Dictation", icon: Mic, Component: DictationSection },
  { id: "integration", label: "Shell & Finder", icon: Terminal, Component: IntegrationSection },
  { id: "shortcuts", label: "Shortcuts", icon: Keyboard, Component: ShortcutsSection },
];

export function SettingsModal() {
  const open = useUi((s) => s.settingsOpen);
  const requested = useUi((s) => s.settingsSection);
  const close = useUi((s) => s.closeSettings);
  const [section, setSection] = useState("appearance");

  useEffect(() => {
    if (open && requested) setSection(requested);
  }, [open, requested]);

  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];
  return (
    <Modal open={open} onClose={close} className="flex h-[min(540px,80vh)] w-[min(760px,calc(100vw-64px))]">
      <nav className="flex w-[190px] shrink-0 flex-col gap-0.5 border-r border-line bg-sidebar p-2">
        <div className="px-2 pb-2 pt-1 text-[11px] font-medium text-faint">Settings</div>
        {SECTIONS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={clsx(
              "flex h-7 items-center gap-2 rounded-md px-2 text-left text-[13px]",
              id === section ? "bg-active text-fg" : "text-muted hover:bg-hover hover:text-fg",
            )}
          >
            <Icon className="h-[15px] w-[15px]" />
            {label}
          </button>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 shrink-0 items-center justify-between px-6">
          <h2 className="text-[15px] font-semibold">{current.label}</h2>
          <button onClick={close} className="flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-hover">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          <current.Component />
        </div>
      </div>
    </Modal>
  );
}
