import { describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => false), convertFileSrc: (p: string) => p, Channel: class {} }));
vi.mock("@tauri-apps/api/path", () => ({ homeDir: async () => "/Users/me" }));

const { guessLinkKind, linkFor } = await import("@/components/markdown/editorLinks");

describe("link kinds", () => {
  it.each([
    ["google.com", "web"],
    ["www.site.org/page?q=1", "web"],
    ["https://example.com", "web"],
    ["localhost:3000", "web"],
    ["/Users/me/Documents/plan.pdf", "file"],
    ["~/Documents/plan.pdf", "file"],
    ["./notes/today.md", "file"],
    ["Meeting notes", "file"],
  ])("%s is a %s link", (value, kind) => {
    expect(guessLinkKind(value)).toBe(kind);
  });
});

describe("linkFor", () => {
  it("adds https to bare domains", async () => {
    expect(await linkFor("google.com", "/notes")).toEqual({ text: "google.com", href: "https://google.com" });
  });

  it("stores files with an absolute, encoded path", async () => {
    expect(await linkFor("~/Documents/Q3 plan.pdf", "/notes")).toEqual({
      text: "Q3 plan.pdf",
      href: "/Users/me/Documents/Q3%20plan.pdf",
    });
    expect(await linkFor("assets/a.png", "/notes")).toEqual({ text: "a.png", href: "/notes/assets/a.png" });
  });
});
