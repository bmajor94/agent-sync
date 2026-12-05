export interface UnifiedDiffOptions {
  oldLabel?: string;
  newLabel?: string;
  context?: number;
  color?: boolean;
}

interface DiffOp {
  type: "equal" | "delete" | "insert";
  line: string;
  oldLine: number;
  newLine: number;
}

const ANSI = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  cyan: "\x1b[36m",
};

function splitLines(text: string): string[] {
  if (text.length === 0) return [];
  const normalized = text.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  if (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  return lines;
}

function computeLcsOps(oldLines: string[], newLines: string[]): DiffOp[] {
  const m = oldLines.length;
  const n = newLines.length;

  // Build DP table from bottom-right for clean forward reconstruction
  const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const ops: DiffOp[] = [];
  let i = 0;
  let j = 0;

  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      ops.push({ type: "equal", line: oldLines[i], oldLine: i + 1, newLine: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: "delete", line: oldLines[i], oldLine: i + 1, newLine: j + 1 });
      i++;
    } else {
      ops.push({ type: "insert", line: newLines[j], oldLine: i + 1, newLine: j + 1 });
      j++;
    }
  }

  while (i < m) {
    ops.push({ type: "delete", line: oldLines[i], oldLine: i + 1, newLine: j + 1 });
    i++;
  }

  while (j < n) {
    ops.push({ type: "insert", line: newLines[j], oldLine: i + 1, newLine: j + 1 });
    j++;
  }

  return ops;
}

export function createUnifiedDiff(
  oldText: string,
  newText: string,
  options: UnifiedDiffOptions = {},
): string {
  if (oldText === newText) return "";

  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);
  const ops = computeLcsOps(oldLines, newLines);

  const hasChanges = ops.some((op) => op.type !== "equal");
  if (!hasChanges) return "";

  const context = options.context ?? 3;
  const color = options.color ?? false;
  const oldLabel = options.oldLabel ?? "a/file";
  const newLabel = options.newLabel ?? "b/file";

  const paint = (text: string, code: string) => (color ? `${code}${text}${ANSI.reset}` : text);

  // Identify changed op indices and group into hunks with context
  const changeIndices: number[] = [];
  for (let idx = 0; idx < ops.length; idx++) {
    if (ops[idx].type !== "equal") {
      changeIndices.push(idx);
    }
  }

  const hunks: Array<{ start: number; end: number }> = [];
  for (const idx of changeIndices) {
    const start = Math.max(0, idx - context);
    const end = Math.min(ops.length - 1, idx + context);
    const prev = hunks[hunks.length - 1];
    if (prev && start <= prev.end + 1) {
      prev.end = Math.max(prev.end, end);
    } else {
      hunks.push({ start, end });
    }
  }

  const output: string[] = [
    paint(`--- ${oldLabel}`, ANSI.bold),
    paint(`+++ ${newLabel}`, ANSI.bold),
  ];

  for (const hunk of hunks) {
    const slice = ops.slice(hunk.start, hunk.end + 1);
    const oldCount = slice.filter((o) => o.type !== "insert").length;
    const newCount = slice.filter((o) => o.type !== "delete").length;

    const firstOld = slice.find((o) => o.type !== "insert")?.oldLine ?? 0;
    const firstNew = slice.find((o) => o.type !== "delete")?.newLine ?? 0;

    const oldStart = oldCount === 0 ? Math.max(0, firstOld - 1) : firstOld;
    const newStart = newCount === 0 ? Math.max(0, firstNew - 1) : firstNew;

    output.push(paint(`@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`, ANSI.cyan));

    for (const op of slice) {
      if (op.type === "equal") {
        output.push(` ${op.line}`);
      } else if (op.type === "delete") {
        output.push(paint(`-${op.line}`, ANSI.red));
      } else {
        output.push(paint(`+${op.line}`, ANSI.green));
      }
    }
  }

  return output.join("\n") + "\n";
}
