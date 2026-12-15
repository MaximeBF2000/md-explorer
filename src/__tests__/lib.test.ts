import { describe, expect, it } from "vitest";
import { splitFrontmatter, joinFrontmatter } from "@/lib/markdown/frontmatter";
import { fuzzyMatch } from "@/lib/fuzzy";
import { findInText } from "@/lib/textSearch";
import { parseCsv, serializeCsv, columnName } from "@/components/csv/csvModel";
import { relative, resolve, dirname } from "@/lib/path";
import { resolveModel } from "@/lib/tauri/ai";

describe("frontmatter", () => {
  it("splits and rejoins", () => {
    const text = "---\ntitle: Hi\ntags: [a]\n---\n\n# Body\n";
    const { frontmatter, body } = splitFrontmatter(text);
    expect(frontmatter).toBe("title: Hi\ntags: [a]");
    expect(body).toBe("# Body\n");
    expect(joinFrontmatter(frontmatter, body)).toBe(text);
  });
  it("leaves documents without front matter alone", () => {
    expect(splitFrontmatter("# Just a note")).toEqual({ frontmatter: null, body: "# Just a note" });
  });
});

describe("fuzzy", () => {
  it("matches subsequences and rejects misses", () => {
    expect(fuzzyMatch("bl", "Bulleted list")).not.toBeNull();
    expect(fuzzyMatch("xyz", "Heading")).toBeNull();
  });
  it("prefers word starts", () => {
    expect(fuzzyMatch("h1", "Heading 1")!.score).toBeGreaterThan(fuzzyMatch("h1", "the fish 1")!.score);
  });
});

describe("find in text", () => {
  it("finds exact matches case-insensitively", () => {
    expect(findInText("Hello hello HELLO", "hello").ranges).toHaveLength(3);
  });
  it("falls back to fuzzy matches", () => {
    const result = findInText("second brain system", "scndbrn");
    expect(result.fuzzy).toBe(true);
    expect(result.ranges.length).toBeGreaterThan(0);
  });
});

describe("csv", () => {
  it("round trips quoted cells", () => {
    const text = 'name,note\nAda,"likes, commas"\nBob,"say ""hi"""\n';
    const data = parseCsv(text, "/x.csv");
    expect(data.rows[1][1]).toBe("likes, commas");
    expect(serializeCsv(data)).toBe(text);
  });
  it("detects tabs for tsv", () => {
    expect(parseCsv("a\tb\n1\t2", "/x.tsv").rows[1]).toEqual(["1", "2"]);
  });
  it("names columns like a spreadsheet", () => {
    expect([columnName(0), columnName(25), columnName(26)]).toEqual(["A", "Z", "AA"]);
  });
});

describe("paths", () => {
  it("resolves and relativizes", () => {
    expect(resolve("/notes/daily", "../assets/a.png")).toBe("/notes/assets/a.png");
    expect(relative("/notes/daily", "/notes/assets/a.png")).toBe("../assets/a.png");
    expect(dirname("/notes/a.md")).toBe("/notes");
  });
});

describe("model resolution", () => {
  it("finds the closest installed model", () => {
    const installed = ["llama3:8b", "qwen4:35b-a3b-nvfp4"];
    expect(resolveModel("qwen4:35b", installed)).toBe("qwen4:35b-a3b-nvfp4");
    expect(resolveModel("mistral", installed)).toBeNull();
  });
});
