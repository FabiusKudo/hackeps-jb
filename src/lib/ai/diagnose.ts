import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { getExercises, getLatestDiagnosis, getStudentAttempts, saveDiagnosis } from "@/lib/db";
import type { Attempt, Exercise, StudentDiagnosis } from "@/lib/types";
import { getModel, getOpenAI } from "./client";
import { misconceptionLabel, MISCONCEPTIONS, isMisconceptionTag } from "./misconceptions";
import { DIAGNOSE_SYSTEM } from "./prompts";

const DiagnosisOutput = z.object({
  hypothesis: z.string(),
  evidence: z.array(z.string()),
  confidence: z.enum(["low", "medium", "high"]),
  needs: z.enum(["support", "challenge", "on_track"]),
});

// Preloaded data so refreshInsights can diagnose many students without re-querying.
export type DiagnoseContext = {
  attempts: Attempt[]; // this student's attempts, oldest first (with fresh misconception tags)
  exercises: Exercise[];
  previous?: StudentDiagnosis;
};

// Deterministic diagnosis from stats + tags. Used without a model and when the model call fails.
export function heuristicDiagnosis(sessionCode: string, studentId: string, attempts: Attempt[]): StudentDiagnosis {
  const base = { studentId, sessionCode, updatedAt: new Date().toISOString() };
  if (attempts.length === 0) {
    return { ...base, hypothesis: "No attempts yet.", evidence: [], confidence: "low", needs: "on_track" };
  }
  const wrong = attempts.filter((a) => !a.correct);
  const hints = attempts.reduce((n, a) => n + a.hintsUsed, 0);
  const tagged = new Map<string, Attempt[]>();
  for (const a of wrong) if (a.misconception) tagged.set(a.misconception, [...(tagged.get(a.misconception) ?? []), a]);
  const [topTag, topList] = [...tagged.entries()].sort((a, b) => b[1].length - a[1].length)[0] ?? [];

  if (wrong.length === 0) {
    return {
      ...base,
      hypothesis: hints === 0 ? "Solving everything without hints; ready for a harder variant." : "Solving correctly with some hint support.",
      evidence: attempts.slice(-3).map((a) => a.id),
      confidence: attempts.length >= 3 ? "high" : "medium",
      needs: hints === 0 && attempts.length >= 2 ? "challenge" : "on_track",
    };
  }
  const struggling = wrong.length >= 2 && wrong.length >= attempts.length / 2;
  const description = topTag && isMisconceptionTag(topTag) ? MISCONCEPTIONS[topTag] : undefined;
  return {
    ...base,
    hypothesis: topTag
      ? `Recurring ${misconceptionLabel(topTag)}${description ? `: ${description.charAt(0).toLowerCase()}${description.slice(1)}` : "."}`
      : `${wrong.length} wrong of ${attempts.length} attempts; no clear pattern yet.`,
    evidence: [
      ...(topList ?? wrong).slice(0, 3).map((a) => a.id),
      `${wrong.length}/${attempts.length} wrong, ${hints} hints used`,
    ],
    confidence: (topList?.length ?? 0) >= 2 ? "medium" : "low",
    needs: struggling || hints >= 4 ? "support" : "on_track",
  };
}

function historyText(attempts: Attempt[], exercises: Exercise[]) {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  return attempts
    .map((a) => {
      const ex = byId.get(a.exerciseId);
      return [
        `[${a.id}] ${a.createdAt}`,
        `exercise: ${ex ? `${ex.title} (${ex.kind}, concept: ${ex.concept})` : a.exerciseId}`,
        `answer: ${JSON.stringify(a.answer)}`,
        `correct: ${a.correct} · hints used: ${a.hintsUsed}`,
        a.misconception ? `tagged misconception: ${a.misconception}` : "",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
}

// Multi-turn: the previous diagnosis is fed back in, so the model confirms, revises or drops its
// earlier hypothesis instead of starting from scratch each time.
export async function diagnoseStudent(
  sessionCode: string,
  studentId: string,
  ctx?: DiagnoseContext,
): Promise<StudentDiagnosis> {
  const attempts = ctx?.attempts ?? (await getStudentAttempts(sessionCode, studentId));
  const heuristic = heuristicDiagnosis(sessionCode, studentId, attempts);
  if (attempts.length === 0) return heuristic;

  const previous = ctx ? ctx.previous : await getLatestDiagnosis(sessionCode, studentId);
  const model = getModel();
  const saveHeuristic = async () => {
    await saveDiagnosis(heuristic);
    return heuristic;
  };
  if (!model) return saveHeuristic();

  const exercises = ctx?.exercises ?? (await getExercises());
  const memory = previous
    ? `Your previous diagnosis (${previous.updatedAt}): "${previous.hypothesis}" (confidence ${previous.confidence}, needs ${previous.needs}). ` +
      `Confirm, revise or drop it based on the attempts — say which in the hypothesis if it changed.`
    : "No previous diagnosis.";

  try {
    const res = await getOpenAI().responses.parse({
      model,
      instructions: DIAGNOSE_SYSTEM,
      input: `Student ${studentId}, ${attempts.length} attempts (oldest first):\n\n${historyText(attempts, exercises)}\n\n${memory}`,
      text: { format: zodTextFormat(DiagnosisOutput, "student_diagnosis") },
    });
    const parsed = DiagnosisOutput.safeParse(res.output_parsed);
    if (parsed.success) {
      const diagnosis: StudentDiagnosis = { ...heuristic, ...parsed.data, evidence: parsed.data.evidence.slice(0, 5) };
      await saveDiagnosis(diagnosis); // /api/hint reads the latest one to aim hints
      return diagnosis;
    }
    console.warn("[diagnose] invalid model output:", parsed.error);
  } catch (err) {
    console.error("[diagnose] model call failed:", err);
  }
  return saveHeuristic();
}
