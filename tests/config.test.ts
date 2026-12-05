import { describe, expect, it } from "vitest";
import { getDefaultConfigYaml, parseConfigYaml } from "../src/config.js";

describe("config parsing & validation", () => {
  it("parses the default starter YAML cleanly", () => {
    const config = parseConfigYaml(getDefaultConfigYaml());
    expect(config.version).toBe(1);
    expect(config.project.name).toBe("my-project");
    expect(config.rules.global.length).toBeGreaterThan(0);
    expect(config.mcp.servers["quota-guard"]).toBeDefined();
    expect(config.targets?.claude).toBe(true);
    expect(config.targets?.grok).toBe(true);
  });

  it("supports minimal config with defaults filled in", () => {
    const config = parseConfigYaml(`
project:
  name: minimal-app
`);
    expect(config.version).toBe(1);
    expect(config.project.techStack).toEqual([]);
    expect(config.project.commands).toEqual({});
    expect(config.rules.global).toEqual([]);
    expect(config.rules.overrides).toEqual({});
    expect(config.mcp.servers).toEqual({});
  });

  it("rejects missing project name with a helpful error", () => {
    expect(() => parseConfigYaml("version: 1\nproject: {}\n")).toThrow(
      /Invalid agent-sync configuration/,
    );
  });

  it("rejects empty rule section without items or content", () => {
    expect(() =>
      parseConfigYaml(`
project:
  name: bad-rule
rules:
  global:
    - title: Empty Section
`),
    ).toThrow(/items.*content/i);
  });
});
