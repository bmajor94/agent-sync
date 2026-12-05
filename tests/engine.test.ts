import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getDefaultConfigYaml, parseConfigYaml } from "../src/config.js";
import { applySync, checkDrift, diffTargets } from "../src/engine.js";

const tempDirs: string[] = [];

function createTempWorkspace(): string {
  const dir = mkdtempSync(join(tmpdir(), "agent-sync-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("sync engine (sync, check, diff)", () => {
  it("supports dry-run without writing files", () => {
    const cwd = createTempWorkspace();
    const config = parseConfigYaml(getDefaultConfigYaml());

    const dry = applySync(config, { cwd, dryRun: true });
    expect(dry.dryRun).toBe(true);
    expect(dry.created).toBeGreaterThan(0);
    expect(existsSync(join(cwd, "CLAUDE.md"))).toBe(false);
    expect(existsSync(join(cwd, ".cursor/mcp.json"))).toBe(false);
  });

  it("writes all targets, passes check, and detects drift on manual edits", () => {
    const cwd = createTempWorkspace();
    const config = parseConfigYaml(getDefaultConfigYaml());

    // Initial check should fail because files are missing
    const before = checkDrift(config, { cwd });
    expect(before.ok).toBe(false);
    expect(before.missing).toBe(before.items.length);

    // Sync creates all files including nested MCP directories
    const synced = applySync(config, { cwd });
    expect(synced.created).toBe(synced.items.length);
    expect(synced.updated).toBe(0);
    expect(existsSync(join(cwd, "CLAUDE.md"))).toBe(true);
    expect(existsSync(join(cwd, "GEMINI.md"))).toBe(true);
    expect(existsSync(join(cwd, "AGENTS.md"))).toBe(true);
    expect(existsSync(join(cwd, ".cursorrules"))).toBe(true);
    expect(existsSync(join(cwd, "GROK.md"))).toBe(true);
    expect(existsSync(join(cwd, ".mcp.json"))).toBe(true);
    expect(existsSync(join(cwd, ".cursor/mcp.json"))).toBe(true);
    expect(existsSync(join(cwd, ".antigravity/mcp.json"))).toBe(true);
    expect(existsSync(join(cwd, ".grok/mcp.json"))).toBe(true);

    // Check passes cleanly
    const clean = checkDrift(config, { cwd });
    expect(clean.ok).toBe(true);
    expect(clean.drifted).toBe(0);
    expect(clean.missing).toBe(0);
    expect(diffTargets(config, { cwd })).toEqual([]);

    // Second sync is idempotent
    const second = applySync(config, { cwd });
    expect(second.created).toBe(0);
    expect(second.updated).toBe(0);
    expect(second.unchanged).toBe(second.items.length);

    // Manually edit GROK.md to simulate drift
    const grokPath = join(cwd, "GROK.md");
    const original = readFileSync(grokPath, "utf-8");
    writeFileSync(grokPath, original + "\n# Unsynced manual edit\n", "utf-8");

    const drifted = checkDrift(config, { cwd });
    expect(drifted.ok).toBe(false);
    expect(drifted.drifted).toBe(1);
    expect(drifted.missing).toBe(0);

    const diffs = diffTargets(config, { cwd });
    expect(diffs).toHaveLength(1);
    expect(diffs[0].targetId).toBe("grok");
    expect(diffs[0].diff).toContain("-# Unsynced manual edit");

    // Re-sync restores clean state
    const repaired = applySync(config, { cwd });
    expect(repaired.updated).toBe(1);
    expect(checkDrift(config, { cwd }).ok).toBe(true);
  });

  it("filters operations when targets option is provided", () => {
    const cwd = createTempWorkspace();
    const config = parseConfigYaml(getDefaultConfigYaml());

    const result = applySync(config, { cwd, targets: ["claude", "grok-mcp"] });
    expect(result.items.map((i) => i.targetId)).toEqual(["claude", "grok-mcp"]);
    expect(existsSync(join(cwd, "CLAUDE.md"))).toBe(true);
    expect(existsSync(join(cwd, ".grok/mcp.json"))).toBe(true);
    expect(existsSync(join(cwd, "AGENTS.md"))).toBe(false);
  });
});
