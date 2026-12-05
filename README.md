# agent-sync

[![CI](https://github.com/bmajor94/agent-sync/actions/workflows/ci.yml/badge.svg)](https://github.com/bmajor94/agent-sync/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**One config file for every AI coding agent in your repo.** `agent-sync` generates,
synchronizes, diffs, and drift-checks rule files (`CLAUDE.md`, `GEMINI.md`, `AGENTS.md`,
`.cursorrules`, `GROK.md`) and MCP client configs (`.mcp.json`, `.cursor/mcp.json`,
`.antigravity/mcp.json`, `.grok/mcp.json`) from a single `agent-sync.yaml`.

> Part of a companion open-source suite alongside [`quota-guard`](https://github.com/bmajor94/quota-guard) (multi-agent quota monitoring & fallback routing).

## Demo

```text
$ npx @bmajor94/agent-sync sync --config examples/agent-sync.yaml --dry-run
TARGET           KIND   PATH                   ACTION
---------------  -----  ---------------------  ----------------
claude           rules  CLAUDE.md              CREATE (dry-run)
antigravity      rules  GEMINI.md              CREATE (dry-run)
codex            rules  AGENTS.md              CREATE (dry-run)
cursor           rules  .cursorrules           CREATE (dry-run)
grok             rules  GROK.md                CREATE (dry-run)
claude-mcp       mcp    .mcp.json              CREATE (dry-run)
cursor-mcp       mcp    .cursor/mcp.json       CREATE (dry-run)
antigravity-mcp  mcp    .antigravity/mcp.json  CREATE (dry-run)
grok-mcp         mcp    .grok/mcp.json         CREATE (dry-run)

Dry run: 9 created, 0 updated, 0 unchanged.

$ npx @bmajor94/agent-sync check
TARGET           KIND   PATH                   STATUS
---------------  -----  ---------------------  -------
claude           rules  CLAUDE.md              IN-SYNC
antigravity      rules  GEMINI.md              IN-SYNC
codex            rules  AGENTS.md              IN-SYNC
cursor           rules  .cursorrules           IN-SYNC
grok             rules  GROK.md                DRIFTED
claude-mcp       mcp    .mcp.json              IN-SYNC
cursor-mcp       mcp    .cursor/mcp.json       IN-SYNC
antigravity-mcp  mcp    .antigravity/mcp.json  IN-SYNC
grok-mcp         mcp    .grok/mcp.json         IN-SYNC

Drift detected: 1 drifted, 0 missing, 8 in sync. Run "agent-sync sync" to update.
```

## The problem

Modern engineering teams switch between Claude Code, Codex, Cursor, Antigravity,
and Grok Build on the same repository. Each tool expects its own rule file and MCP
config path. Within a week, `CLAUDE.md`, `AGENTS.md`, `.cursorrules`, `GEMINI.md`,
and `GROK.md` silently diverge — and one agent runs with stale rules or missing MCP servers.

## The solution

`agent-sync` treats `agent-sync.yaml` as the single source of truth and:

- Generates deterministic rule files for **Claude Code**, **Antigravity / Gemini**, **Codex**, **Cursor**, and **Grok Build**
- Generates sorted, deterministic MCP JSON configs for each client (with per-target server filtering)
- Supports global shared rules plus per-agent overrides
- Provides `--dry-run` previews, colorized unified `diff` output, and CI-ready `check` drift detection (exit code `2`)

## Architecture

```mermaid
flowchart LR
    A[agent-sync.yaml] -->|YAML + Zod validation| B(Config Loader)
    B --> C[Target Registry]
    C --> D1[Rule Targets<br/>CLAUDE.md · GEMINI.md · AGENTS.md<br/>.cursorrules · GROK.md]
    C --> D2[MCP Targets<br/>.mcp.json · .cursor/mcp.json<br/>.antigravity/mcp.json · .grok/mcp.json]
    D1 & D2 --> E[Sync Planner & LCS Diff Engine]
    E --> F1[CLI: sync --dry-run]
    E --> F2[CLI: check — exit 2 on drift]
    E --> F3[CLI: diff — unified diff]
    A -.starter template.-> F4[CLI: init]
```

## Quickstart

```bash
# Try it immediately against the bundled example without modifying any files
npx @bmajor94/agent-sync sync --config examples/agent-sync.yaml --dry-run
npx @bmajor94/agent-sync diff --config examples/agent-sync.yaml

# Initialize a starter agent-sync.yaml in your repository
npx @bmajor94/agent-sync init

# Generate/update all configured agent rule files and MCP configs
npx @bmajor94/agent-sync sync

# Verify there is zero drift (ideal for CI)
npx @bmajor94/agent-sync check
```

## CLI Reference

### `init`

```text
agent-sync init [--config <path>] [--cwd <dir>] [--force]
```

Writes a well-commented starter `agent-sync.yaml` (including a `quota-guard` MCP server example).

### `sync`

```text
agent-sync sync [--config <path>] [--cwd <dir>] [--target <id>] [--dry-run] [--json]
```

Generates and updates all enabled target files. Use `--dry-run` to preview planned changes without touching disk, or `--target claude,grok` to limit to specific targets.

### `check`

```text
agent-sync check [--config <path>] [--cwd <dir>] [--target <id>] [--json]
```

Compares on-disk files against the rendered output from `agent-sync.yaml`. Exits with:
- `0` — all targets are in sync
- `2` — one or more targets are drifted or missing (CI gate)
- `1` — configuration or runtime error

Example GitHub Actions step:

```yaml
- name: Verify AI agent configs are in sync
  run: npx @bmajor94/agent-sync check
```

### `diff`

```text
agent-sync diff [--config <path>] [--cwd <dir>] [--target <id>] [--no-color] [--exit-code]
```

Prints standard unified diffs for any drifted or missing target files. Pass `--exit-code` to exit with code `2` when differences exist.

## Built-in Targets

| Target ID | Aliases | Kind | Default Path |
|---|---|---|---|
| `claude` | — | `rules` | `CLAUDE.md` |
| `antigravity` | `gemini` | `rules` | `GEMINI.md` |
| `codex` | — | `rules` | `AGENTS.md` |
| `cursor` | — | `rules` | `.cursorrules` |
| `grok` | — | `rules` | `GROK.md` |
| `claude-mcp` | — | `mcp` | `.mcp.json` |
| `cursor-mcp` | — | `mcp` | `.cursor/mcp.json` |
| `antigravity-mcp` | `gemini-mcp` | `mcp` | `.antigravity/mcp.json` |
| `grok-mcp` | — | `mcp` | `.grok/mcp.json` |
| `mcp` | — | `mcp` | `mcp.json` |

## Example `agent-sync.yaml`

```yaml
version: 1

project:
  name: my-project
  description: "Multi-agent TypeScript repository."
  techStack:
    - TypeScript (ESM, NodeNext)
    - Vitest
  commands:
    typecheck: npm run typecheck
    test: npm test

rules:
  global:
    - title: Code Quality
      items:
        - Run `npm run typecheck && npm test` before finishing changes.
        - Never commit secrets; use `${ENV_VAR}` placeholders.
  overrides:
    claude:
      - "Explain architectural tradeoffs before large refactors."
    grok:
      - "Keep CLI outputs deterministic and easy to demo with npx."

mcp:
  servers:
    quota-guard:
      command: npx
      args: ["-y", "quota-guard-mcp", "mcp"]

targets:
  claude: true
  antigravity: true
  codex: true
  cursor: true
  grok: true
  claude-mcp: true
  cursor-mcp: true
  grok-mcp: true
```

See [`examples/agent-sync.yaml`](examples/agent-sync.yaml) for the full annotated example.

## Extending with custom targets

`agent-sync` uses a pluggable `SyncTarget` interface (`src/types.ts`). Implement
`render(config, options)` and register it via `registerTarget()` (`src/targets/index.ts`)
to add support for Windsurf, GitHub Copilot, Aider, or any custom internal agent.

## Contributing

Issues and PRs welcome. Run `npm run typecheck && npm run build && npm test` before submitting.

## License

MIT © 2026 agent-sync contributors
