// Server-side check that a generated hint doesn't give away the solution.
// Pure function — no I/O — so it's easy to test and reason about.
import type { Exercise } from "@/lib/types";

export type GuardResult = { ok: true } | { ok: false; reasons: string[] };

const squash = (s: string) => s.toLowerCase().replace(/\s+/g, "");
const tokenize = (s: string) =>
  s.toLowerCase().match(/[a-z_]\w*|\d+|==|!=|<=|>=|\+=|-=|[^\s\w]/g) ?? [];

function jaccard(a: Set<string>, b: Set<string>) {
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / (a.size + b.size - inter || 1);
}

// Does any stretch of the hint look like `line`, verbatim or slightly edited (i.e. a fix)?
function nearCopyOf(hint: string, line: string, threshold = 0.7) {
  const target = tokenize(line);
  if (target.length < 4) return false;
  const targetSet = new Set(target);
  const toks = tokenize(hint);
  for (let size = target.length - 2; size <= target.length + 2; size++) {
    for (let i = 0; i + size <= toks.length; i++) {
      if (jaccard(new Set(toks.slice(i, i + size)), targetSet) >= threshold) return true;
    }
  }
  return false;
}

const containsLine = (hint: string, line: string) =>
  squash(line).length >= 5 && squash(hint).includes(squash(line));

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Every non-empty output line appears in the hint as a whole word/phrase, in order.
function revealsOutput(hint: string, expected: string) {
  const parts = expected.split("\n").map((l) => l.trim()).filter(Boolean);
  if (!parts.length) return false;
  const pattern = parts.map((p) => `(?<![\\w])${escapeRe(p)}(?![\\w])`).join("[\\s\\S]*?");
  return new RegExp(pattern, "i").test(hint);
}

export function checkHint(text: string, exercise: Exercise): GuardResult {
  const reasons: string[] = [];

  if (/```/.test(text)) reasons.push("contains a code block");

  if (exercise.kind === "find_bug" && exercise.bugLine !== undefined) {
    const bug = exercise.lines[exercise.bugLine];
    if (bug && nearCopyOf(text, bug)) {
      reasons.push("quotes the buggy line or a corrected version of it");
    }
    const shown = exercise.bugLine + 1; // UI shows 1-based line numbers
    if (new RegExp(`\\blines?\\s*(?:#|no\\.?|number)?\\s*${shown}\\b`, "i").test(text)) {
      reasons.push("points to the buggy line by number");
    }
  }

  if (exercise.kind === "predict_output" && exercise.expectedOutput) {
    if (revealsOutput(text, exercise.expectedOutput)) reasons.push("states the expected output");
  }

  if (exercise.kind === "parsons") {
    const quoted = exercise.lines.filter((l) => containsLine(text, l)).length;
    if (quoted >= 2) reasons.push("quotes several solution lines, revealing their order");
  }

  return reasons.length ? { ok: false, reasons } : { ok: true };
}
