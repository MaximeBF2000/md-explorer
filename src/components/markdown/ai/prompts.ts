import type { ChatMessage } from "@/lib/tauri/ai";

/** How much of the note is sent as context, in characters. */
const CONTEXT_CHARS = 8000;

const SYSTEM = [
  "You are a writing assistant built into a markdown note-taking app.",
  "Reply ONLY with the markdown to put in the note: no preamble, no explanation, no closing remarks, and do not wrap the answer in a code fence.",
  "Use markdown formatting (headings, lists, tables, **bold**, code) when it helps.",
  "Write in the same language as the note unless the instruction asks for another language.",
].join(" ");

export const EDIT_ACTIONS = [
  { label: "Improve writing", prompt: "Improve the writing: clearer, more concise, better flow. Keep the meaning." },
  { label: "Fix spelling & grammar", prompt: "Fix spelling, grammar and punctuation. Change nothing else." },
  { label: "Make shorter", prompt: "Make it shorter while keeping the key points." },
  { label: "Make longer", prompt: "Expand it with more detail and examples." },
  { label: "Simplify", prompt: "Rewrite it in simpler, plainer language." },
  { label: "Professional tone", prompt: "Rewrite it in a professional tone." },
  { label: "Summarize", prompt: "Summarize it in a few bullet points." },
  { label: "Translate to English", prompt: "Translate it to English." },
  { label: "Translate to French", prompt: "Translate it to French." },
];

export const WRITE_ACTIONS = [
  { label: "Continue writing", prompt: "Continue writing from the cursor, matching the style and topic of the document." },
  { label: "Summarize this note", prompt: "Write a concise summary of the whole note as a short TL;DR followed by key bullet points." },
  { label: "Extract action items", prompt: "List the action items from this note as a markdown to-do list (- [ ] item)." },
  { label: "Brainstorm ideas", prompt: "Brainstorm ideas related to the topic of this note, as a bulleted list." },
  { label: "Draft an outline", prompt: "Draft a structured outline with headings for this note's topic." },
];

function clip(text: string, max: number, keep: "start" | "end"): string {
  if (text.length <= max) return text;
  return keep === "end" ? "…" + text.slice(text.length - max) : text.slice(0, max) + "…";
}

/** Messages for rewriting a selection. */
export function editMessages(instruction: string, selection: string, documentText: string): ChatMessage[] {
  return [
    { role: "system", content: SYSTEM },
    {
      role: "user",
      content: [
        `Here is the note for context:\n<note>\n${clip(documentText, CONTEXT_CHARS, "start")}\n</note>`,
        `Here is the selected text to rewrite:\n<selection>\n${selection}\n</selection>`,
        `Instruction: ${instruction}`,
        "Reply with the rewritten selection only.",
      ].join("\n\n"),
    },
  ];
}

/** Messages for writing new content at the cursor. */
export function writeMessages(instruction: string, before: string, after: string): ChatMessage[] {
  return [
    { role: "system", content: SYSTEM },
    {
      role: "user",
      content: [
        `Here is the note. The cursor is at <cursor/>.\n<note>\n${clip(before, CONTEXT_CHARS * 0.75, "end")}<cursor/>${clip(after, CONTEXT_CHARS * 0.25, "start")}\n</note>`,
        `Instruction: ${instruction}`,
        "Reply with only the new content to insert at the cursor.",
      ].join("\n\n"),
    },
  ];
}

/** Follow-up: refine a previous answer. */
export function refineMessages(base: ChatMessage[], previous: string, followUp: string): ChatMessage[] {
  return [...base, { role: "assistant", content: previous }, { role: "user", content: `${followUp}\n\nReply with the full revised content only.` }];
}
