import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createUnifiedDiff } from "./diff.js";
import { resolveActiveTargets } from "./targets/index.js";
import type {
  AgentSyncConfig,
  CheckResult,
  DiffItem,
  DriftStatus,
  SyncAction,
  SyncPlanItem,
  SyncResult,
} from "./types.js";

export interface EngineOptions {
  cwd?: string;
  targets?: string[];
  displayConfigPath?: string;
}

export interface SyncOptions extends EngineOptions {
  dryRun?: boolean;
}

export interface DiffOptions extends EngineOptions {
  color?: boolean;
  context?: number;
}

export function planSync(config: AgentSyncConfig, options: EngineOptions = {}): SyncPlanItem[] {
  const cwd = options.cwd ?? process.cwd();
  const displayConfigPath = options.displayConfigPath ?? "agent-sync.yaml";
  const activeTargets = resolveActiveTargets(config, options.targets, displayConfigPath);

  return activeTargets.map(({ target, options: targetOptions }) => {
    const absolutePath = resolve(cwd, targetOptions.path);
    const expectedContent = target.render(config, targetOptions);
    const exists = existsSync(absolutePath);
    const existingContent = exists ? readFileSync(absolutePath, "utf-8") : null;

    let action: SyncAction;
    let status: DriftStatus;

    if (existingContent === null) {
      action = "create";
      status = "missing";
    } else if (existingContent === expectedContent) {
      action = "unchanged";
      status = "in-sync";
    } else {
      action = "update";
      status = "drifted";
    }

    return {
      targetId: target.id,
      kind: target.kind,
      relativePath: targetOptions.path,
      absolutePath,
      action,
      status,
      existingContent,
      expectedContent,
    };
  });
}

export function applySync(config: AgentSyncConfig, options: SyncOptions = {}): SyncResult {
  const dryRun = options.dryRun ?? false;
  const items = planSync(config, options);

  let created = 0;
  let updated = 0;
  let unchanged = 0;

  for (const item of items) {
    if (item.action === "create") {
      created++;
    } else if (item.action === "update") {
      updated++;
    } else {
      unchanged++;
    }

    if (!dryRun && item.action !== "unchanged") {
      mkdirSync(dirname(item.absolutePath), { recursive: true });
      writeFileSync(item.absolutePath, item.expectedContent, "utf-8");
    }
  }

  return {
    dryRun,
    items,
    created,
    updated,
    unchanged,
  };
}

export function checkDrift(config: AgentSyncConfig, options: EngineOptions = {}): CheckResult {
  const items = planSync(config, options);

  let inSync = 0;
  let drifted = 0;
  let missing = 0;

  for (const item of items) {
    if (item.status === "in-sync") inSync++;
    else if (item.status === "drifted") drifted++;
    else missing++;
  }

  return {
    ok: drifted === 0 && missing === 0,
    items,
    inSync,
    drifted,
    missing,
  };
}

export function diffTargets(config: AgentSyncConfig, options: DiffOptions = {}): DiffItem[] {
  const items = planSync(config, options);
  const diffs: DiffItem[] = [];

  for (const item of items) {
    if (item.status === "in-sync") continue;

    const diff = createUnifiedDiff(item.existingContent ?? "", item.expectedContent, {
      oldLabel: item.existingContent === null ? "/dev/null" : `a/${item.relativePath}`,
      newLabel: `b/${item.relativePath}`,
      color: options.color ?? false,
      context: options.context ?? 3,
    });

    diffs.push({
      targetId: item.targetId,
      kind: item.kind,
      relativePath: item.relativePath,
      status: item.status,
      diff,
    });
  }

  return diffs;
}
