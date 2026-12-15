import { describe, expect, it, vi } from "vitest";
import { Editor } from "@tiptap/core";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(), convertFileSrc: (p: string) => `asset://${p}`, Channel: class {} }));

const { buildExtensions } = await import("@/components/markdown/extensions");
const { prepareMarkdownForEditor } = await import("@/lib/markdown/html");

function roundTrip(markdown: string): string {
  const editor = new Editor({
    extensions: buildExtensions({ path: "/notes/a.md", baseDir: "/notes" }),
    content: prepareMarkdownForEditor(markdown),
    contentType: "markdown",
  });
  const out = editor.getMarkdown();
  editor.destroy();
  return out;
}

const normalize = (s: string) => s.trim().replace(/\n{3,}/g, "\n\n");

describe("markdown round trip", () => {
  const cases: Record<string, string> = {
    headings: "# Title\n\n## Section\n\n### Sub",
    emphasis: "Some **bold**, *italic*, ~~strike~~ and `code`.",
    link: "A [link](https://example.com) here.",
    bullets: "- one\n- two\n  - nested",
    ordered: "1. first\n2. second",
    tasks: "- [ ] todo\n- [x] done",
    quote: "> quoted text",
    code: "```ts\nconst a = 1;\n```",
    rule: "above\n\n---\n\nbelow",
    image: "![alt text](assets/pic.png)",
    highlight: "This is ==marked== text.",
    table: "| A   | B   |\n| --- | --- |\n| 1   | 2   |",
    nestedTasks: "- [ ] parent\n  - [x] child",
    mixed: "# Meeting\n\nNotes from **today**:\n\n- Decide on [the plan](./plan.md)\n- Q&A at 3pm\n\n> Remember the deadline.",
    literals: "Use 2 * 3, snake_case_name, a < b, R&D and ~approx.",
    escapedStars: "Not \\*emphasis\\* here.",
    escapedHeading: "\\# not a heading",
    escapedBrackets: "Literal \\[brackets\\] stay.",
  };
  for (const [name, markdown] of Object.entries(cases)) {
    it(`keeps ${name}`, () => {
      expect(normalize(roundTrip(markdown))).toBe(normalize(markdown));
    });
  }
});

describe("markdown spacing", () => {
  it("keeps a single blank line between a list and a table", () => {
    const markdown = "- [ ] a\n- [x] b\n\n| A   | B   |\n| --- | --- |\n| 1   | 2   |";
    expect(roundTrip(markdown).trimEnd()).toBe(markdown);
  });

  it("keeps a single blank line after a table", () => {
    const markdown = "| A   | B   |\n| --- | --- |\n| 1   | 2   |\n\nAfter";
    expect(roundTrip(markdown).trimEnd()).toBe(markdown);
  });
});

describe("media", () => {
  it("keeps a plain image as markdown", () => {
    expect(roundTrip("![cat](assets/cat.png)").trim()).toBe("![cat](assets/cat.png)");
  });

  it("keeps a resized image as an img tag with its width", () => {
    const markdown = '<img src="assets/cat.png" alt="cat" width="320">';
    expect(roundTrip(markdown).trim()).toBe(markdown);
  });

  it("keeps a video block", () => {
    const markdown = 'Before\n\n<video src="assets/clip.mp4" controls></video>\n\nAfter';
    expect(roundTrip(markdown).trim()).toBe(markdown);
  });

  it("keeps links to files with spaces", () => {
    const markdown = "[Q3 plan.pdf](docs/Q3%20plan.pdf)";
    expect(roundTrip(markdown).trim()).toBe(markdown);
  });
});

describe("resized media", () => {
  it("keeps a resized video's width", () => {
    const markdown = '<video src="/Users/me/clips/demo.mp4" controls width="420"></video>';
    expect(roundTrip(markdown).trim()).toBe(markdown);
  });
});
