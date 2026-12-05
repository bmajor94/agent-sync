import { describe, expect, it } from "vitest";
import { createUnifiedDiff } from "../src/diff.js";

describe("createUnifiedDiff", () => {
  it("returns empty string for identical texts", () => {
    expect(createUnifiedDiff("a\nb\n", "a\nb\n")).toBe("");
  });

  it("produces unified diff for new files", () => {
    const diff = createUnifiedDiff("", "line 1\nline 2\n", {
      oldLabel: "/dev/null",
      newLabel: "b/CLAUDE.md",
    });
    expect(diff).toContain("--- /dev/null");
    expect(diff).toContain("+++ b/CLAUDE.md");
    expect(diff).toContain("@@ -0,0 +1,2 @@");
    expect(diff).toContain("+line 1");
    expect(diff).toContain("+line 2");
  });

  it("produces accurate hunks with context for modified lines", () => {
    const before = "line 1\nline 2\nline 3\nline 4\nline 5\n";
    const after = "line 1\nline 2\nline THREE\nline 4\nline 5\n";
    const diff = createUnifiedDiff(before, after, {
      oldLabel: "a/GROK.md",
      newLabel: "b/GROK.md",
      context: 1,
    });

    expect(diff).toContain("--- a/GROK.md");
    expect(diff).toContain("+++ b/GROK.md");
    expect(diff).toContain("@@ -2,3 +2,3 @@");
    expect(diff).toContain(" line 2");
    expect(diff).toContain("-line 3");
    expect(diff).toContain("+line THREE");
    expect(diff).toContain(" line 4");
  });
});
