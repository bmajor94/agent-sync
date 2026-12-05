export {
  DEFAULT_CONFIG_FILENAME,
  getDefaultConfigYaml,
  loadConfig,
  parseConfigYaml,
  type LoadedConfig,
} from "./config.js";
export { createUnifiedDiff, type UnifiedDiffOptions } from "./diff.js";
export {
  applySync,
  checkDrift,
  diffTargets,
  planSync,
  type DiffOptions,
  type EngineOptions,
  type SyncOptions,
} from "./engine.js";
export {
  getTarget,
  listTargets,
  registerTarget,
  resolveActiveTargets,
  resolveTargetId,
  type ActiveTarget,
} from "./targets/index.js";
export { BUILTIN_MARKDOWN_TARGETS, renderMarkdownRules } from "./targets/markdown.js";
export { BUILTIN_MCP_TARGETS, renderMcpJson } from "./targets/mcp.js";
export * from "./types.js";
