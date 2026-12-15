import { useEffect, useState } from "react";
import { useSettings } from "@/store/settings";
import { ai, resolveModel } from "@/lib/tauri/ai";
import { dictation, type DownloadProgress } from "@/lib/tauri/dictation";
import { pickFile, shellIntegration, type ShellStatus } from "@/lib/tauri/app";
import { formatBytes } from "@/lib/format";
import { useUi } from "@/store/ui";
import { Button } from "@/components/ui/Button";
import { Kbd } from "@/components/ui/Kbd";
import { Row, Segmented, Status, TextField, Toggle } from "./controls";

export function AppearanceSection() {
  const s = useSettings();
  return (
    <>
      <Row label="Theme" hint="⌘L switches between light and dark.">
        <Segmented
          value={s.theme}
          onChange={(theme) => s.update({ theme })}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
            { value: "system", label: "System" },
          ]}
        />
      </Row>
      <Row label="Interface size" hint="⌘+, ⌘− and ⌘0 also work.">
        <ScaleSlider value={s.uiScale} min={0.8} max={1.6} onChange={(uiScale) => s.update({ uiScale })} />
      </Row>
      <Row label="Note text size" hint="Relative to the interface.">
        <ScaleSlider value={s.fontScale} min={0.8} max={1.4} onChange={(fontScale) => s.update({ fontScale })} />
      </Row>
      <Row label="Wide editor" hint="Use a wider column for notes.">
        <Toggle checked={s.wideEditor} onChange={(wideEditor) => s.update({ wideEditor })} />
      </Row>
    </>
  );
}

export function EditorSection() {
  const s = useSettings();
  return (
    <>
      <Row label="Open markdown as" hint="⌘E toggles a file between the two.">
        <Segmented
          value={s.defaultMarkdownMode}
          onChange={(defaultMarkdownMode) => s.update({ defaultMarkdownMode })}
          options={[
            { value: "rich", label: "Preview" },
            { value: "raw", label: "Raw" },
          ]}
        />
      </Row>
      <Row label="Line numbers" hint="Shown on the left in raw markdown.">
        <Toggle checked={s.lineNumbers} onChange={(lineNumbers) => s.update({ lineNumbers })} />
      </Row>
      <Row label="Spell checking">
        <Toggle checked={s.spellcheck} onChange={(spellcheck) => s.update({ spellcheck })} />
      </Row>
      <Row label="Show hidden files" hint="Files and folders starting with a dot.">
        <Toggle checked={s.showHidden} onChange={(showHidden) => s.update({ showHidden })} />
      </Row>
      <Row label="Reopen last folder at launch">
        <Toggle checked={s.restoreLastWorkspace} onChange={(restoreLastWorkspace) => s.update({ restoreLastWorkspace })} />
      </Row>
    </>
  );
}

export function AiSection() {
  const s = useSettings();
  const [models, setModels] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    ai.listModels(s.ollamaUrl)
      .then((m) => !stale && (setModels(m), setError(null)))
      .catch((e) => !stale && (setModels(null), setError(String(e))));
    return () => {
      stale = true;
    };
  }, [s.ollamaUrl]);

  const resolved = models ? resolveModel(s.aiModel, models) : null;
  return (
    <>
      <p className="mb-2 text-[12px] leading-relaxed text-muted">
        AI runs locally through <span className="text-fg">Ollama</span>. Select text and choose <span className="text-fg">Ask AI</span>, or type <span className="text-fg">/ai</span> in a note.
      </p>
      <Row label="Ollama address">
        <TextField value={s.ollamaUrl} onChange={(e) => s.update({ ollamaUrl: e.target.value })} className="w-56" />
      </Row>
      <Row
        label="Model"
        hint={
          error ? (
            <Status ok={false}>{error}</Status>
          ) : models === null ? (
            <Status ok={null}>Connecting…</Status>
          ) : resolved ? (
            <Status ok>Using {resolved}</Status>
          ) : (
            <Status ok={false}>Not installed — run “ollama pull {s.aiModel}”</Status>
          )
        }
      >
        <div className="flex items-center gap-2">
          <TextField value={s.aiModel} onChange={(e) => s.update({ aiModel: e.target.value })} className="w-44" list="ollama-models" />
          <datalist id="ollama-models">{models?.map((m) => <option key={m} value={m} />)}</datalist>
        </div>
      </Row>
    </>
  );
}

export function DictationSection() {
  const s = useSettings();
  const [found, setFound] = useState<string | null | undefined>(undefined);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);

  const refresh = () => dictation.status(s.speechModelPath).then((st) => setFound(st.modelPath)).catch(() => setFound(null));
  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.speechModelPath]);

  const download = async () => {
    setProgress({ downloaded: 0, total: null });
    try {
      await dictation.downloadModel(setProgress);
      useUi.getState().toast("Speech model ready", "success");
      await refresh();
    } catch (e) {
      useUi.getState().toast(String(e), "error");
    } finally {
      setProgress(null);
    }
  };

  return (
    <>
      <p className="mb-2 text-[12px] leading-relaxed text-muted">
        Dictation is transcribed on your Mac with <span className="text-fg">NVIDIA Parakeet Ultra</span>; audio never leaves the device. Press <Kbd>⌘D</Kbd> or type <span className="text-fg">/dictate</span>.
      </p>
      <Row
        label="Speech model"
        hint={
          found === undefined ? (
            <Status ok={null}>Looking…</Status>
          ) : found ? (
            <Status ok>
              <span className="max-w-[300px] truncate" title={found}>{found}</span>
            </Status>
          ) : (
            <Status ok={false}>Not found</Status>
          )
        }
      >
        <div className="flex gap-2">
          {!found && (
            <Button size="sm" variant="primary" onClick={download} disabled={!!progress}>
              {progress ? `${formatBytes(progress.downloaded)}${progress.total ? ` / ${formatBytes(progress.total)}` : ""}` : "Download (700 MB)"}
            </Button>
          )}
          <Button
            size="sm"
            onClick={async () => {
              const file = await pickFile([{ name: "GGUF model", extensions: ["gguf"] }]);
              if (file) s.update({ speechModelPath: file });
            }}
          >
            Choose…
          </Button>
          {s.speechModelPath && (
            <Button size="sm" variant="ghost" onClick={() => s.update({ speechModelPath: "" })}>
              Auto
            </Button>
          )}
        </div>
      </Row>
    </>
  );
}

export function IntegrationSection() {
  const [status, setStatus] = useState<ShellStatus | null>(null);
  const refresh = () => shellIntegration.status().then(setStatus).catch(() => setStatus(null));
  useEffect(() => {
    void refresh();
  }, []);

  return (
    <>
      <Row
        label="Terminal command"
        hint={
          status?.cliPath ? (
            <Status ok>Installed at {status.cliPath} — run “mdeditor .”</Status>
          ) : (
            <span>Open folders with <code className="font-mono">mdeditor .</code> or <code className="font-mono">mdeditor ./notes</code></span>
          )
        }
      >
        <Button
          size="sm"
          onClick={async () => {
            try {
              const r = await shellIntegration.installCli();
              useUi.getState().toast(r.onPath ? `Installed ${r.path}` : `Installed ${r.path}. Add its folder to your PATH.`, "success");
              await refresh();
            } catch (e) {
              useUi.getState().toast(String(e), "error");
            }
          }}
        >
          {status?.cliPath ? "Reinstall" : "Install"}
        </Button>
      </Row>
      <Row
        label="Finder Quick Action"
        hint={status?.quickActionInstalled ? <Status ok>Right-click a folder → Quick Actions → Open in MDExplorer</Status> : "Adds “Open in MDExplorer” to Finder's right-click menu."}
      >
        <Button
          size="sm"
          onClick={async () => {
            try {
              await shellIntegration.installQuickAction();
              useUi.getState().toast("Quick Action installed", "success");
              await refresh();
            } catch (e) {
              useUi.getState().toast(String(e), "error");
            }
          }}
        >
          {status?.quickActionInstalled ? "Reinstall" : "Install"}
        </Button>
      </Row>
      <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
        MDExplorer also appears in Finder's <span className="text-fg">Open With</span> menu for markdown, text, CSV and code files.
      </p>
    </>
  );
}

const SHORTCUTS: [string, string][] = [
  ["Search files & notes", "⌘K"],
  ["Find in file", "⌘F"],
  ["Toggle dark mode", "⌘L"],
  ["Preview / raw markdown", "⌘E"],
  ["New note", "⌘N"],
  ["Open folder", "⌘O"],
  ["Save now", "⌘S"],
  ["Close tab", "⌘W"],
  ["Toggle sidebar", "⌘\\"],
  ["Dictate", "⌘D"],
  ["Next / previous tab", "⌘⌥→ / ⌘⌥←"],
  ["Reveal file in sidebar", "⌘⇧E"],
  ["Slash commands", "/"],
  ["Ask AI on selection", "Select text → Ask AI"],
  ["Zoom interface", "⌘+ / ⌘− / ⌘0"],
];

export function ShortcutsSection() {
  return (
    <div>
      {SHORTCUTS.map(([label, keys]) => (
        <div key={label} className="flex items-center justify-between border-b border-line py-2 text-[12.5px] last:border-0">
          <span className="text-fg">{label}</span>
          <span className="font-medium text-muted">{keys}</span>
        </div>
      ))}
    </div>
  );
}

function ScaleSlider({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="range"
        min={min}
        max={max}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-32 accent-[var(--accent)]"
      />
      <span className="w-10 text-right text-[12px] tabular-nums text-muted">{Math.round(value * 100)}%</span>
    </div>
  );
}
