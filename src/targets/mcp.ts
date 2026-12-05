import type { AgentSyncConfig, McpServerConfig, SyncTarget } from "../types.js";

interface McpTargetSpec {
  id: string;
  aliases?: string[];
  agentId?: string;
  label: string;
  defaultPath: string;
  description: string;
}

function serverMatchesTarget(server: McpServerConfig, spec: McpTargetSpec): boolean {
  if (server.disabled) return false;
  if (!server.targets || server.targets.length === 0) return true;

  const accepted = new Set<string>([
    spec.id,
    ...(spec.aliases ?? []),
    ...(spec.agentId ? [spec.agentId] : []),
  ]);

  return server.targets.some((t) => accepted.has(t));
}

function sortRecord(record: Record<string, string>): Record<string, string> {
  const sorted: Record<string, string> = {};
  for (const key of Object.keys(record).sort()) {
    sorted[key] = record[key];
  }
  return sorted;
}

export function renderMcpJson(config: AgentSyncConfig, spec: McpTargetSpec): string {
  const mcpServers: Record<
    string,
    { command: string; args: string[]; env?: Record<string, string> }
  > = {};

  const names = Object.keys(config.mcp.servers).sort();
  for (const name of names) {
    const server = config.mcp.servers[name];
    if (!serverMatchesTarget(server, spec)) continue;

    const entry: { command: string; args: string[]; env?: Record<string, string> } = {
      command: server.command,
      args: [...server.args],
    };

    if (server.env && Object.keys(server.env).length > 0) {
      entry.env = sortRecord(server.env);
    }

    mcpServers[name] = entry;
  }

  return JSON.stringify({ mcpServers }, null, 2) + "\n";
}

function createMcpTarget(spec: McpTargetSpec): SyncTarget {
  return {
    id: spec.id,
    aliases: spec.aliases,
    kind: "mcp",
    label: spec.label,
    defaultPath: spec.defaultPath,
    description: spec.description,
    render(config) {
      return renderMcpJson(config, spec);
    },
  };
}

export const BUILTIN_MCP_TARGETS: SyncTarget[] = [
  createMcpTarget({
    id: "claude-mcp",
    agentId: "claude",
    label: "Claude Code MCP",
    defaultPath: ".mcp.json",
    description: "Claude Code project MCP configuration (.mcp.json)",
  }),
  createMcpTarget({
    id: "cursor-mcp",
    agentId: "cursor",
    label: "Cursor MCP",
    defaultPath: ".cursor/mcp.json",
    description: "Cursor MCP configuration (.cursor/mcp.json)",
  }),
  createMcpTarget({
    id: "antigravity-mcp",
    aliases: ["gemini-mcp"],
    agentId: "antigravity",
    label: "Antigravity MCP",
    defaultPath: ".antigravity/mcp.json",
    description: "Antigravity MCP configuration (.antigravity/mcp.json)",
  }),
  createMcpTarget({
    id: "grok-mcp",
    agentId: "grok",
    label: "Grok Build MCP",
    defaultPath: ".grok/mcp.json",
    description: "Grok Build MCP configuration (.grok/mcp.json)",
  }),
  createMcpTarget({
    id: "mcp",
    label: "Generic MCP",
    defaultPath: "mcp.json",
    description: "Generic MCP configuration (mcp.json)",
  }),
];
