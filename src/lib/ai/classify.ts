// Step 1 of the AI loop: tag ONE wrong attempt with a misconception from the fixed taxonomy.
// Rule-based guess first (free, deterministic), then a short structured-output model call that may
// confirm or override it. Without a model, the rule-based guess is the answer.
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import type { Attempt, Exercise } from "@/lib/types";
import { getModel, getOpenAI } from "./client";
import { describeAnswer } from "./hints";
import { isMisconceptionTag, MISCONCEPTION_TAGS, MISCONCEPTIONS } from "./misconceptions";
import { CLASSIFY_SYSTEM } from "./prompts";

export type Classification = { misconception?: string; evidence?: string };

const ClassifyOutput = z.object({
  misconception: z.enum([...MISCONCEPTION_TAGS, "unclear"]),
  evidence: z.string().max(240),
});

const indent = (line: string) => line.length - line.trimStart().length;

// Indices of the lines inside the block opened by `head` (more indented, until the block ends).
function blockBody(lines: string[], head: number): number[] {
  const out: number[] = [];
  for (let i = head + 1; i < lines.length && indent(lines[i]) > indent(lines[head]); i++) out.push(i);
  return out;
}

function guessParsons(ex: Exercise, answer: unknown): Classification {
  if (!Array.isArray(answer)) return {};
  const pos = new Map<number, number>(answer.map((idx, p) => [Number(idx), p]));
  const at = (i: number) => pos.get(i) ?? -1;
  const { lines } = ex;
  const loop = lines.findIndex((l) => /^\s*(for|while)\b/.test(l));

  if (loop >= 0) {
    const body = blockBody(lines, loop);
    const lastBody = Math.max(...body.map(at));
    const after = lines.findIndex((l, i) => i > loop && !body.includes(i) && indent(l) <= indent(lines[loop]));
    if (after >= 0 && /^\s*(return|print)\b/.test(lines[after]) && at(after) < lastBody) {
      return { misconception: "return_inside_loop", evidence: `Placed "${lines[after].trim()}" before the loop body finished.` };
    }
    const init = lines.findIndex(
      (l, i) => i < loop && indent(l) === indent(lines[loop]) && /^\s*\w+\s*=[^=]/.test(l),
    );
    if (init >= 0 && at(init) > at(loop)) {
      return { misconception: "init_inside_loop", evidence: `Placed "${lines[init].trim()}" after the loop header, so it would reset each time.` };
    }
  }
  const cond = lines.findIndex((l) => /^\s*if\b/.test(l));
  if (cond >= 0 && blockBody(lines, cond).some((i) => at(i) < at(cond))) {
    return { misconception: "condition_order", evidence: `Put the action before the check "${lines[cond].trim()}".` };
  }
  return { misconception: "statement_order", evidence: "Lines are out of order without a more specific pattern." };
}

function guessFindBug(ex: Exercise, answer: unknown): Classification {
  const line = (answer as { line?: unknown } | null)?.line;
  if (typeof line !== "number" || ex.bugLine === undefined || line === ex.bugLine) return {};
  if (line > ex.bugLine) {
    return {
      misconception: "symptom_not_cause",
      evidence: `Picked line ${line + 1}, which runs after the real cause — likely where the error shows up.`,
    };
  }
  // Picked an earlier line: they didn't see the bug, so tag by what kind of bug it is.
  const bug = ex.lines[ex.bugLine] ?? "";
  const missed = `Picked line ${line + 1} and missed the real bug`;
  if (/range\(|len\(|[<>]=?|[+-]\s*1\b/.test(bug)) return { misconception: "off_by_one", evidence: `${missed} (a boundary).` };
  if (/^\s*(if|while|elif)\b[^=]*[^=!<>]=[^=]/.test(bug)) return { misconception: "assign_vs_compare", evidence: `${missed} (= vs ==).` };
  return {};
}

const norm = (s: string) => s.toLowerCase().replace(/["'\[\](){}\s,]/g, "");

function guessPredict(ex: Exercise, answer: unknown): Classification {
  const got = (answer as { output?: unknown } | null)?.output;
  if (typeof got !== "string" || !ex.expectedOutput) return {};
  if (norm(got) === norm(ex.expectedOutput)) {
    return { misconception: "output_format", evidence: "Right values, but the output is written in a different shape." };
  }
  const exp = ex.expectedOutput.trim().split("\n");
  const act = got.trim().split("\n");
  const offByOne = exp.some((e, i) => {
    const a = Number(act[i]?.trim());
    const b = Number(e.trim());
    return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) === 1;
  });
  if (/refer|alias|mutab|list/i.test(`${ex.concept} ${ex.title}`)) {
    return { misconception: "copy_vs_reference", evidence: `Predicted "${got.replaceAll("\n", " / ")}" as if the change didn't affect the other name.` };
  }
  if (offByOne) return { misconception: "off_by_one", evidence: "A predicted number is off by exactly one." };
  return {};
}

// Deterministic baseline; also the fallback when no model is configured.
export function guessMisconception(ex: Exercise, answer: unknown): Classification {
  if (ex.kind === "parsons") return guessParsons(ex, answer);
  if (ex.kind === "find_bug") return guessFindBug(ex, answer);
  return guessPredict(ex, answer);
}

function classifyInput(ex: Exercise, attempt: Attempt, guess: Classification) {
  const secret =
    ex.kind === "find_bug"
      ? `Bug is on line ${(ex.bugLine ?? 0) + 1}.`
      : ex.kind === "predict_output"
        ? `Expected output:\n${ex.expectedOutput}`
        : "The code above is in the correct order.";
  return [
    `Exercise (${ex.kind}, concept: ${ex.concept}): ${ex.title}`,
    ex.lines.map((l, i) => `${i + 1}| ${l}`).join("\n"),
    secret,
    `Student's wrong answer:\n${describeAnswer(ex, attempt.answer)}`,
    `Hints used: ${attempt.hintsUsed}`,
    `Rule-based guess: ${guess.misconception ?? "none"}${guess.evidence ? ` (${guess.evidence})` : ""}`,
    `Tags:\n${Object.entries(MISCONCEPTIONS)
      .map(([k, v]) => `- ${k}: ${v}`)
      .join("\n")}`,
  ].join("\n\n");
}

// Correct attempts stay untagged. An attempt that already has a valid tag keeps it (no model call).
export async function classifyAttempt(attempt: Attempt, exercise: Exercise): Promise<Classification> {
  if (attempt.correct) return {};
  if (attempt.misconception) return { misconception: attempt.misconception };

  const guess = guessMisconception(exercise, attempt.answer);
  const model = getModel();
  if (!model) return guess;

  try {
    const res = await getOpenAI().responses.parse({
      model,
      instructions: CLASSIFY_SYSTEM,
      input: classifyInput(exercise, attempt, guess),
      text: { format: zodTextFormat(ClassifyOutput, "misconception") },
    });
    const parsed = ClassifyOutput.safeParse(res.output_parsed);
    if (parsed.success) {
      const { misconception, evidence } = parsed.data;
      if (misconception === "unclear") return guess;
      if (isMisconceptionTag(misconception)) return { misconception, evidence };
    }
    console.warn("[classify] invalid model output:", parsed.error ?? res.output_parsed);
  } catch (err) {
    console.error("[classify] model call failed:", err);
  }
  return guess;
}
