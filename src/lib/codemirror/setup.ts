import { EditorState, type Extension } from "@codemirror/state";
import {
  EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter,
  drawSelection, dropCursor, rectangularSelection, crosshairCursor, highlightSpecialChars,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import {
  bracketMatching, foldGutter, foldKeymap, indentOnInput, LanguageDescription,
} from "@codemirror/language";
import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { highlightSelectionMatches } from "@codemirror/search";
import { languages } from "@codemirror/language-data";
import { editorTheme, editorHighlighting } from "./theme";
import { findHighlightField } from "./findHighlight";
import { basename } from "@/lib/path";

interface SetupOptions {
  wrap?: boolean;
  readOnly?: boolean;
}

/** Line numbers and fold markers; kept apart so they can be switched on and off live. */
export function lineNumberGutter(): Extension {
  return [lineNumbers(), foldGutter(), highlightActiveLineGutter()];
}

export function baseExtensions({ wrap = false, readOnly = false }: SetupOptions): Extension[] {
  return [
    highlightSpecialChars(),
    history(),
    drawSelection(),
    dropCursor(),
    EditorState.allowMultipleSelections.of(true),
    indentOnInput(),
    bracketMatching(),
    closeBrackets(),
    rectangularSelection(),
    crosshairCursor(),
    highlightActiveLine(),
    highlightSelectionMatches(),
    keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...foldKeymap, indentWithTab]),
    wrap ? EditorView.lineWrapping : [],
    EditorState.readOnly.of(readOnly),
    editorTheme,
    editorHighlighting,
    findHighlightField,
  ];
}

/** Loads the language support for a file name, if CodeMirror knows the language. */
export async function languageFor(path: string): Promise<Extension | null> {
  const description = LanguageDescription.matchFilename(languages, basename(path));
  if (!description) return null;
  try {
    return await description.load();
  } catch {
    return null;
  }
}
