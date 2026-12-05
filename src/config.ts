import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import YAML from "yaml";
import { AgentSyncConfigSchema, type AgentSyncConfig } from "./types.js";

export const DEFAULT_CONFIG_FILENAME = "agent-sync.yaml";

export interface LoadedConfig {
  config: AgentSyncConfig;
  configPath: string;
  displayPath: string;
}

export function parseConfigYaml(rawYaml: string): AgentSyncConfig {
  const parsed = YAML.parse(rawYaml);
  const result = AgentSyncConfigSchema.safeParse(parsed);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "<root>"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid agent-sync configuration:\n${details}`);
  }
  return result.data;
}

export function loadConfig(configPath?: string, cwd: string = process.cwd()): LoadedConfig {
  const displayPath = configPath ?? DEFAULT_CONFIG_FILENAME;
  const resolvedPath = resolve(cwd, displayPath);

  if (!existsSync(resolvedPath)) {
    throw new Error(
      `Configuration file not found: ${resolvedPath}\nRun "agent-sync init" to create a starter ${DEFAULT_CONFIG_FILENAME}.`,
    );
  }

  const raw = readFileSync(resolvedPath, "utf-8");
  const config = parseConfigYaml(raw);

  return {
    config,
    configPath: resolvedPath,
    displayPath,
  };
}

export function getDefaultConfigYaml(): string {
  return `# agent-sync.yaml — Single source of truth for multi-agent rules and MCP configs
version: 1

project:
  name: my-project
  description: "Multi-agent TypeScript project with shared coding standards and MCP tools."
  techStack:
    - TypeScript (ESM, NodeNext)
    - Node.js >= 20
    - Vitest
  commands:
    install: npm install
    typecheck: npm run typecheck
    build: npm run build
    test: npm test

rules:
  # Rules shared across all AI coding agents
  global:
    - title: Code Quality & Testing
      items:
        - Run typecheck and tests before finishing any code change.
        - Keep modules small, typed, and free of unused dependencies.
        - Prefer deterministic outputs and explicit error messages.
    - title: Security & Git Hygiene
      items:
        - Never commit API keys, tokens, or secrets — use environment variables.
        - Ask for confirmation before destructive git operations or force pushes.

  # Agent-specific additions
  overrides:
    claude:
      - "Use concise diffs and explain architectural tradeoffs before large refactors."
    codex:
      - "Focus on focused, test-verified implementation patches."
    cursor:
      - "Follow existing file naming and ESM (.js import extension) conventions."
    antigravity:
      - "Coordinate multi-step tasks with clear verification checkpoints."
    grok:
      - "Prioritize fast iteration, clean TypeScript types, and reproducible CLI examples."

mcp:
  servers:
    # Companion MCP server from the same suite (https://github.com/bmajor94/quota-guard)
    quota-guard:
      command: npx
      args:
        - -y
        - quota-guard-mcp
        - mcp

targets:
  # Agent rule files
  claude: true          # CLAUDE.md
  antigravity: true     # GEMINI.md
  codex: true           # AGENTS.md
  cursor: true          # .cursorrules
  grok: true            # GROK.md

  # MCP client configs
  claude-mcp: true      # .mcp.json
  cursor-mcp: true      # .cursor/mcp.json
  antigravity-mcp: true # .antigravity/mcp.json
  grok-mcp: true        # .grok/mcp.json
`;
}
