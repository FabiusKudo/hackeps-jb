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

// "line 3", "línea 3", "línia nº 3", "the third line", "la tercera línia" (en/es/ca).
const LINE_WORD = "(?:lines?|l[ií]neas?|l[ií]ni(?:a|es))";
const ORDINALS: Record<number, string[]> = {
  1: ["first", "primera", "primer", "primero"],
  2: ["second", "segunda", "segundo", "segona", "segon"],
  3: ["third", "tercera", "tercer", "tercero"],
  4: ["fourth", "cuarta", "cuarto", "quarta", "quart"],
  5: ["fifth", "quinta", "quinto", "cinquena", "cinquè"],
  6: ["sixth", "sexta", "sexto", "sisena", "sisè"],
  7: ["seventh", "séptima", "septima", "setena", "setè"],
  8: ["eighth", "octava", "octavo", "vuitena", "vuitè"],
};

function pointsAtLine(text: string, shown: number) {
  const num = new RegExp(`(?<![\\p{L}])${LINE_WORD}\\s*(?:#|no\\.?|nº|n\\.?º|n[uú]m(?:ero|\\.)?|number)?\\s*${shown}(?!\\d)`, "iu");
  if (num.test(text)) return true;
  const ord = ORDINALS[shown];
  if (!ord) return false;
  const o = `(?:${ord.join("|")})`;
  return new RegExp(`(?<![\\p{L}])${o}\\s+${LINE_WORD}|${LINE_WORD}\\s+${o}(?![\\p{L}])`, "iu").test(text);
}

export function checkHint(text: string, exercise: Exercise): GuardResult {
  const reasons: string[] = [];

  if (/```/.test(text)) reasons.push("contains a code block");

  if (exercise.kind === "find_bug" && exercise.bugLine !== undefined) {
    const bug = exercise.lines[exercise.bugLine];
    if (bug && nearCopyOf(text, bug)) {
      reasons.push("quotes the buggy line or a corrected version of it");
    }
    if (pointsAtLine(text, exercise.bugLine + 1)) reasons.push("points to the buggy line by number"); // UI is 1-based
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
