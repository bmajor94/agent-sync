import { z } from "zod";

export const RuleSectionSchema = z
  .object({
    title: z.string().min(1),
    items: z.array(z.string().min(1)).optional(),
    content: z.string().min(1).optional(),
  })
  .refine((section) => (section.items && section.items.length > 0) || Boolean(section.content), {
    message: "Rule section must define either non-empty 'items' or 'content'.",
  });

export const RuleEntrySchema = z.union([z.string().min(1), RuleSectionSchema]);

export const McpServerSchema = z.object({
  command: z.string().min(1),
  args: z.array(z.string()).default([]),
  env: z.record(z.string(), z.string()).optional(),
  disabled: z.boolean().default(false),
  targets: z.array(z.string().min(1)).optional(),
});

export const TargetOptionObjectSchema = z.object({
  enabled: z.boolean().default(true),
  path: z.string().min(1).optional(),
  header: z.boolean().default(true),
});

export const TargetOptionSchema = z.union([z.boolean(), TargetOptionObjectSchema]);

export const ProjectMetaSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  techStack: z.array(z.string().min(1)).default([]),
  commands: z.record(z.string(), z.string()).default({}),
  architecture: z.string().optional(),
});

export const RulesConfigSchema = z.object({
  global: z.array(RuleEntrySchema).default([]),
  overrides: z.record(z.string(), z.array(RuleEntrySchema)).default({}),
});

export const McpConfigSchema = z.object({
  servers: z.record(z.string(), McpServerSchema).default({}),
});

export const AgentSyncConfigSchema = z.object({
  version: z.literal(1).default(1),
  project: ProjectMetaSchema,
  rules: RulesConfigSchema.default({ global: [], overrides: {} }),
  mcp: McpConfigSchema.default({ servers: {} }),
  targets: z.record(z.string(), TargetOptionSchema).optional(),
});

export type RuleSection = z.infer<typeof RuleSectionSchema>;
export type RuleEntry = z.infer<typeof RuleEntrySchema>;
export type McpServerConfig = z.infer<typeof McpServerSchema>;
export type TargetOption = z.infer<typeof TargetOptionSchema>;
export type ProjectMeta = z.infer<typeof ProjectMetaSchema>;
export type AgentSyncConfig = z.infer<typeof AgentSyncConfigSchema>;

export type TargetKind = "rules" | "mcp";

export interface ResolvedTargetOptions {
  id: string;
  path: string;
  header: boolean;
  configPath: string;
}

export interface SyncTarget {
  id: string;
  aliases?: string[];
  kind: TargetKind;
  label: string;
  defaultPath: string;
  description: string;
  render(config: AgentSyncConfig, options: ResolvedTargetOptions): string;
}

export type SyncAction = "create" | "update" | "unchanged";
export type DriftStatus = "in-sync" | "drifted" | "missing";

export interface SyncPlanItem {
  targetId: string;
  kind: TargetKind;
  relativePath: string;
  absolutePath: string;
  action: SyncAction;
  status: DriftStatus;
  existingContent: string | null;
  expectedContent: string;
}

export interface SyncResult {
  dryRun: boolean;
  items: SyncPlanItem[];
  created: number;
  updated: number;
  unchanged: number;
}

export interface CheckResult {
  ok: boolean;
  items: SyncPlanItem[];
  inSync: number;
  drifted: number;
  missing: number;
}

export interface DiffItem {
  targetId: string;
  kind: TargetKind;
  relativePath: string;
  status: DriftStatus;
  diff: string;
}
