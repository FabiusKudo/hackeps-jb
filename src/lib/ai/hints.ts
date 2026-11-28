import type { Exercise, Hint } from "@/lib/types";
import { getOpenAI, hasOpenAIKey, MODEL } from "./client";
import { checkHint } from "./hintGuard";
import { HINT_SYSTEM } from "./prompts";

const MAX_TRIES = 3;

const FALLBACK: Record<Hint["level"], string> = {
  1: "What do you expect this code to do, step by step? Where might that differ from what actually happens?",
  2: "Pick one small input and trace it line by line. Which line first does something you didn't expect?",
  3: "Look closely at the boundaries: the first and last values, and which lines run inside versus outside each block. Which of those have you checked?",
};

function describeAnswer(exercise: Exercise, answer: unknown) {
  if (exercise.kind === "parsons" && Array.isArray(answer)) {
    return answer.map((i) => exercise.lines[Number(i)] ?? "?").join("\n");
  }
  return JSON.stringify(answer);
}

function userPrompt(exercise: Exercise, answer: unknown, level: Hint["level"], rejected: string[]) {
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
    `Give a level ${level} hint.`,
    rejected.length
      ? `Your previous hints were rejected because they ${rejected.join("; ")}. Write a different hint that avoids this.`
      : "",
  ].join("\n\n");
}

export type HintResult = { hint: Hint; source: "model" | "fallback"; rejections: string[][] };

export async function generateHint(
  exercise: Exercise,
  answer: unknown,
  level: Hint["level"],
): Promise<HintResult> {
  const rejections: string[][] = [];
  const fallback = (): HintResult => ({ hint: { level, text: FALLBACK[level] }, source: "fallback", rejections });

  if (!hasOpenAIKey()) return fallback();

  try {
    for (let i = 0; i < MAX_TRIES; i++) {
      const res = await getOpenAI().responses.create({
        model: MODEL,
        instructions: HINT_SYSTEM,
        input: userPrompt(exercise, answer, level, rejections.flat()),
      });
      const text = res.output_text.trim();
      const check = checkHint(text, exercise);
      if (text && check.ok) return { hint: { level, text }, source: "model", rejections };
      rejections.push(check.ok ? ["were empty"] : check.reasons);
      console.warn(`[hint] rejected try ${i + 1} for ${exercise.id}:`, rejections.at(-1));
    }
  } catch (err) {
    console.error("[hint] model call failed:", err);
  }
  return fallback();
}
