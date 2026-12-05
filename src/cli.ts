#!/usr/bin/env node
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Command } from "commander";
import { DEFAULT_CONFIG_FILENAME, getDefaultConfigYaml, loadConfig } from "./config.js";
import { applySync, checkDrift, diffTargets } from "./engine.js";

const program = new Command();

program
  .name("agent-sync")
  .description(
    "Generate, sync, diff, and drift-check AI coding agent rule files and MCP configs from a single agent-sync.yaml.",
  )
  .version("0.1.0");

function printTable(headers: string[], rows: string[][]): void {
  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => String(r[i]).length)),
  );
  const formatRow = (cells: string[]) => cells.map((c, i) => c.padEnd(widths[i])).join("  ");

  console.log(formatRow(headers));
  console.log(widths.map((w) => "-".repeat(w)).join("  "));
  for (const row of rows) {
    console.log(formatRow(row));
  }
}

function parseTargetsOption(value: string, previous: string[] = []): string[] {
  const split = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return [...previous, ...split];
}

program
  .command("init")
  .description(`Write a starter ${DEFAULT_CONFIG_FILENAME} in the target directory.`)
  .option("--config <path>", `Output path for config file`, DEFAULT_CONFIG_FILENAME)
  .option("--cwd <dir>", "Working directory", process.cwd())
  .option("--force", "Overwrite existing config file", false)
  .action((opts) => {
    const outPath = resolve(opts.cwd, opts.config);
    if (existsSync(outPath) && !opts.force) {
      console.error(`${opts.config} already exists. Use --force to overwrite.`);
      process.exitCode = 1;
      return;
    }

    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, getDefaultConfigYaml(), "utf-8");
    console.log(`Wrote ${opts.config}`);
  });

program
  .command("sync")
  .description("Generate and sync all configured agent rule files and MCP configs.")
  .option("--config <path>", `Path to ${DEFAULT_CONFIG_FILENAME}`)
  .option("--cwd <dir>", "Working directory for generated files", process.cwd())
  .option("--target <id>", "Limit to specific target(s) (repeatable or comma-separated)", parseTargetsOption, [])
  .option("--dry-run", "Preview changes without writing files", false)
  .option("--json", "Output JSON instead of a table", false)
  .action((opts) => {
    try {
      const { config, displayPath } = loadConfig(opts.config, opts.cwd);
      const result = applySync(config, {
        cwd: opts.cwd,
        targets: opts.target.length > 0 ? opts.target : undefined,
        displayConfigPath: displayPath,
        dryRun: opts.dryRun,
      });

      if (opts.json) {
        const payload = {
          dryRun: result.dryRun,
          created: result.created,
          updated: result.updated,
          unchanged: result.unchanged,
          items: result.items.map((item) => ({
            target: item.targetId,
            kind: item.kind,
            path: item.relativePath,
            action: item.action,
          })),
        };
        console.log(JSON.stringify(payload, null, 2));
        return;
      }

      const rows = result.items.map((item) => [
        item.targetId,
        item.kind,
        item.relativePath,
        result.dryRun && item.action !== "unchanged"
          ? `${item.action.toUpperCase()} (dry-run)`
          : item.action.toUpperCase(),
      ]);

      printTable(["TARGET", "KIND", "PATH", "ACTION"], rows);
      console.log("");
      const prefix = result.dryRun ? "Dry run" : "Synced";
      console.log(
        `${prefix}: ${result.created} created, ${result.updated} updated, ${result.unchanged} unchanged.`,
      );
    } catch (err) {
      console.error((err as Error).message);
      process.exitCode = 1;
    }
  });

program
  .command("check")
  .description("Detect drift or missing generated files (exits with code 2 on drift for CI).")
  .option("--config <path>", `Path to ${DEFAULT_CONFIG_FILENAME}`)
  .option("--cwd <dir>", "Working directory for generated files", process.cwd())
  .option("--target <id>", "Limit to specific target(s) (repeatable or comma-separated)", parseTargetsOption, [])
  .option("--json", "Output JSON instead of a table", false)
  .action((opts) => {
    try {
      const { config, displayPath } = loadConfig(opts.config, opts.cwd);
      const result = checkDrift(config, {
        cwd: opts.cwd,
        targets: opts.target.length > 0 ? opts.target : undefined,
        displayConfigPath: displayPath,
      });

      if (opts.json) {
        const payload = {
          ok: result.ok,
          inSync: result.inSync,
          drifted: result.drifted,
          missing: result.missing,
          items: result.items.map((item) => ({
            target: item.targetId,
            kind: item.kind,
            path: item.relativePath,
            status: item.status,
          })),
        };
        console.log(JSON.stringify(payload, null, 2));
      } else {
        const rows = result.items.map((item) => [
          item.targetId,
          item.kind,
          item.relativePath,
          item.status.toUpperCase(),
        ]);
        printTable(["TARGET", "KIND", "PATH", "STATUS"], rows);
        console.log("");
        if (result.ok) {
          console.log(`All ${result.inSync} target(s) are in sync.`);
        } else {
          console.log(
            `Drift detected: ${result.drifted} drifted, ${result.missing} missing, ${result.inSync} in sync. Run "agent-sync sync" to update.`,
          );
        }
      }

      if (!result.ok) {
        process.exitCode = 2;
      }
    } catch (err) {
      console.error((err as Error).message);
      process.exitCode = 1;
    }
  });

program
  .command("diff")
  .description("Show unified diffs between existing files and generated outputs.")
  .option("--config <path>", `Path to ${DEFAULT_CONFIG_FILENAME}`)
  .option("--cwd <dir>", "Working directory for generated files", process.cwd())
  .option("--target <id>", "Limit to specific target(s) (repeatable or comma-separated)", parseTargetsOption, [])
  .option("--no-color", "Disable ANSI color output")
  .option("--exit-code", "Exit with code 2 if any differences exist", false)
  .action((opts) => {
    try {
      const { config, displayPath } = loadConfig(opts.config, opts.cwd);
      const useColor = Boolean(opts.color && process.stdout.isTTY);
      const diffs = diffTargets(config, {
        cwd: opts.cwd,
        targets: opts.target.length > 0 ? opts.target : undefined,
        displayConfigPath: displayPath,
        color: useColor,
      });

      if (diffs.length === 0) {
        console.log("All targets are in sync — no differences.");
        return;
      }

      for (const entry of diffs) {
        console.log(`# ${entry.targetId} (${entry.relativePath}) [${entry.status}]`);
        process.stdout.write(entry.diff);
        console.log("");
      }

      if (opts.exitCode) {
        process.exitCode = 2;
      }
    } catch (err) {
      console.error((err as Error).message);
      process.exitCode = 1;
    }
  });

program.parseAsync(process.argv);
