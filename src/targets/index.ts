import type { AgentSyncConfig, ResolvedTargetOptions, SyncTarget, TargetOption } from "../types.js";
import { BUILTIN_MARKDOWN_TARGETS } from "./markdown.js";
import { BUILTIN_MCP_TARGETS } from "./mcp.js";

const registry = new Map<string, SyncTarget>();
const aliasMap = new Map<string, string>();

export function registerTarget(target: SyncTarget): void {
  registry.set(target.id, target);
  if (target.aliases) {
    for (const alias of target.aliases) {
      aliasMap.set(alias, target.id);
    }
  }
}

for (const target of [...BUILTIN_MARKDOWN_TARGETS, ...BUILTIN_MCP_TARGETS]) {
  registerTarget(target);
}

export function resolveTargetId(idOrAlias: string): string | undefined {
  if (registry.has(idOrAlias)) return idOrAlias;
  return aliasMap.get(idOrAlias);
}

export function getTarget(idOrAlias: string): SyncTarget | undefined {
  const canonical = resolveTargetId(idOrAlias);
  return canonical ? registry.get(canonical) : undefined;
}

export function listTargets(): SyncTarget[] {
  return Array.from(registry.values());
}

export interface ActiveTarget {
  target: SyncTarget;
  options: ResolvedTargetOptions;
}

function normalizeTargetOption(
  target: SyncTarget,
  raw: TargetOption | undefined,
  configPath: string,
): { enabled: boolean; options: ResolvedTargetOptions } {
  if (raw === undefined || raw === true) {
    return {
      enabled: true,
      options: {
        id: target.id,
        path: target.defaultPath,
        header: true,
        configPath,
      },
    };
  }

  if (raw === false) {
    return {
      enabled: false,
      options: {
        id: target.id,
        path: target.defaultPath,
        header: true,
        configPath,
      },
    };
  }

  return {
    enabled: raw.enabled,
    options: {
      id: target.id,
      path: raw.path ?? target.defaultPath,
      header: raw.header,
      configPath,
    },
  };
}

export function resolveActiveTargets(
  config: AgentSyncConfig,
  filterIds?: string[],
  displayConfigPath: string = "agent-sync.yaml",
): ActiveTarget[] {
  const configuredEntries = new Map<string, TargetOption>();

  if (config.targets && Object.keys(config.targets).length > 0) {
    for (const [rawId, option] of Object.entries(config.targets)) {
      const canonical = resolveTargetId(rawId);
      if (!canonical) {
        const known = listTargets()
          .map((t) => t.id)
          .join(", ");
        throw new Error(`Unknown target "${rawId}" in config. Available targets: ${known}`);
      }
      configuredEntries.set(canonical, option);
    }
  } else {
    // Sensible defaults when `targets` is omitted
    for (const target of BUILTIN_MARKDOWN_TARGETS) {
      configuredEntries.set(target.id, true);
    }
    if (Object.keys(config.mcp.servers).length > 0) {
      configuredEntries.set("claude-mcp", true);
      configuredEntries.set("cursor-mcp", true);
    }
  }

  let canonicalFilter: Set<string> | null = null;
  if (filterIds && filterIds.length > 0) {
    canonicalFilter = new Set<string>();
    for (const rawId of filterIds) {
      const canonical = resolveTargetId(rawId);
      if (!canonical) {
        const known = listTargets()
          .map((t) => t.id)
          .join(", ");
        throw new Error(`Unknown target "${rawId}". Available targets: ${known}`);
      }
      canonicalFilter.add(canonical);
      // If user explicitly passes --target <id>, include it even if omitted from config.targets
      if (!configuredEntries.has(canonical)) {
        configuredEntries.set(canonical, true);
      }
    }
  }

  const active: ActiveTarget[] = [];
  for (const [id, rawOption] of configuredEntries.entries()) {
    if (canonicalFilter && !canonicalFilter.has(id)) continue;
    const target = registry.get(id);
    if (!target) continue;

    const normalized = normalizeTargetOption(target, rawOption, displayConfigPath);
    if (!normalized.enabled) continue;

    active.push({ target, options: normalized.options });
  }

  return active;
}
