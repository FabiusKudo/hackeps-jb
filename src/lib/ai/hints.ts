import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import type { Exercise, Hint, StudentDiagnosis } from "@/lib/types";
import { getModel, getOpenAI } from "./client";
import { checkHint } from "./hintGuard";
import { EXPLAIN_SYSTEM, HINT_SYSTEM } from "./prompts";

const MAX_TRIES = 3;
const DEFAULT_LANGUAGE = "English"; // client should pass the student's language

const HintOutput = z.object({ text: z.string().min(1).max(400) });

const FALLBACK: Record<Hint["level"], string> = {
  1: "What do you expect this code to do, step by step? Where might that differ from what actually happens?",
  2: "Pick one small input and trace it line by line. Which line first does something you didn't expect?",
  3: "Look closely at the boundaries: the first and last values, and which lines run inside versus outside each block. Which of those have you checked?",
};

export function describeAnswer(exercise: Exercise, answer: unknown) {
  if (exercise.kind === "parsons" && Array.isArray(answer)) {
    return answer.map((i) => exercise.lines[Number(i)] ?? "?").join("\n");
  }
  if (exercise.kind === "find_bug") {
    // Answers are 0-based; the prompt listing is 1-based — translate so the model doesn't mix them up.
    const line = (answer as { line?: unknown } | null)?.line;
    if (typeof line === "number") return `picked line ${line + 1}: ${exercise.lines[line] ?? "?"}`;
  }
  if (exercise.kind === "predict_output") {
    const output = (answer as { output?: unknown } | null)?.output;
    if (typeof output === "string") return `predicted output:\n${output}`;
  }
  return JSON.stringify(answer);
}

export type HintInput = {
  exercise: Exercise;
  answer: unknown;
  level: Hint["level"];
  language?: string;
  diagnosis?: StudentDiagnosis; // latest for this student, if any — used to aim the hint
  previousHints: string[]; // hints already given on this exercise, oldest first
};

function diagnosisBlock(d: StudentDiagnosis | undefined) {
  if (!d) return "";
  return [
    "Teacher-side diagnosis of this student (secret — never mention it; use it to aim the hint):",
    `- likely misconception: ${d.hypothesis} (confidence: ${d.confidence})`,
    `- needs: ${d.needs}`,
  ].join("\n");
}

function userPrompt(
  { exercise, answer, level, language, diagnosis, previousHints }: HintInput,
  rejected: string[],
) {
  const code = exercise.lines.map((l, i) => `${i + 1}| ${l}`).join("\n");
  const solution =
    exercise.kind === "find_bug"
      ? `Bug is on line ${(exercise.bugLine ?? 0) + 1} (secret).`
      : exercise.kind === "predict_output"
        ? `Expected output (secret):\n${exercise.expectedOutput}`
        : "The code above is in the correct order (secret).";
  return [
    `Exercise (${exercise.kind}, concept: ${exercise.concept}, ${exercise.language}): ${exercise.title}`,
    code,
    solution,
    `Student's answer:\n${describeAnswer(exercise, answer)}`,
    diagnosisBlock(diagnosis),
    previousHints.length
      ? `Hints already given on this exercise (build on them, don't repeat):\n${previousHints.map((h) => `- ${h}`).join("\n")}`
      : "",
    `Give a level ${level} hint.`,
    `Reply in: ${language ?? DEFAULT_LANGUAGE}.`,
    rejected.length
      ? `Your previous hints were rejected because they ${rejected.join("; ")}. Write a different hint that avoids this.`
      : "",
  ].join("\n\n");
}

const EXPLAIN_FALLBACK: Record<Exercise["kind"], string> = {
  parsons: "That order works! Can you explain why each line has to be exactly where you put it?",
  find_bug: "You found it! In your own words, what goes wrong when that line runs?",
  predict_output: "Correct! Can you explain why the code prints exactly that?",
};

// Answer is already correct: no fix-hint, ask the student to explain instead. Not counted as a hint used.
export async function generateExplainQuestion(input: Omit<HintInput, "level" | "previousHints">): Promise<string> {
  const { exercise, answer, language } = input;
  const model = getModel();
  if (!model) return EXPLAIN_FALLBACK[exercise.kind];
  try {
    const res = await getOpenAI().responses.parse({
      model,
      instructions: EXPLAIN_SYSTEM,
      input: [
        `Exercise (${exercise.kind}, concept: ${exercise.concept}, ${exercise.language}): ${exercise.title}`,
        exercise.lines.map((l, i) => `${i + 1}| ${l}`).join("\n"),
        `Student's (correct) answer:\n${describeAnswer(exercise, answer)}`,
        `Reply in: ${language ?? DEFAULT_LANGUAGE}.`,
      ].join("\n\n"),
      text: { format: zodTextFormat(HintOutput, "explain_question") },
    });
    const parsed = HintOutput.safeParse(res.output_parsed);
    if (parsed.success && !parsed.data.text.includes("```")) return parsed.data.text.trim();
  } catch (err) {
    console.error("[hint] explain call failed:", err);
  }
  return EXPLAIN_FALLBACK[exercise.kind];
}

export type HintResult ={ hint: Hint; source: "model" | "fallback"; rejections: string[][] };

export async function generateHint(input: HintInput): Promise<HintResult> {
  const { exercise, level } = input;
  const rejections: string[][] = [];
  const fallback = (): HintResult => ({ hint: { level, text: FALLBACK[level] }, source: "fallback", rejections });

  const model = getModel();
  if (!model) return fallback();

  try {
    for (let i = 0; i < MAX_TRIES; i++) {
      const res = await getOpenAI().responses.parse({
        model,
        instructions: HINT_SYSTEM,
        input: userPrompt(input, rejections.flat()),
        text: { format: zodTextFormat(HintOutput, "hint") },
      });
      const parsed = HintOutput.safeParse(res.output_parsed);
      if (!parsed.success) {
        rejections.push(["did not match the required format"]);
        continue;
      }
      const text = parsed.data.text.trim();
      const check = checkHint(text, exercise);
      if (check.ok) return { hint: { level, text }, source: "model", rejections };
      rejections.push(check.reasons);
      console.warn(`[hint] rejected try ${i + 1} for ${exercise.id}:`, check.reasons);
    }
  } catch (err) {
    console.error("[hint] model call failed:", err);
  }
  return fallback();
}
