import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { getExercises, getLatestDiagnosis, getStudentAttempts, saveDiagnosis } from "@/lib/db";
import type { StudentDiagnosis } from "@/lib/types";
import { getModel, getOpenAI } from "./client";
import { DIAGNOSE_SYSTEM } from "./prompts";

const DiagnosisOutput = z.object({
  hypothesis: z.string(),
  evidence: z.array(z.string()),
  confidence: z.enum(["low", "medium", "high"]),
  needs: z.enum(["support", "challenge", "on_track"]),
});

export async function diagnoseStudent(sessionCode: string, studentId: string): Promise<StudentDiagnosis> {
  const base = { studentId, sessionCode, updatedAt: new Date().toISOString() };
  const attempts = await getStudentAttempts(sessionCode, studentId);

  if (attempts.length === 0) {
    return { ...base, hypothesis: "No attempts yet.", evidence: [], confidence: "low", needs: "on_track" };
  }

  const previous = await getLatestDiagnosis(sessionCode, studentId);
  const fallback = (): StudentDiagnosis =>
    previous ?? { ...base, hypothesis: "Not enough signal to diagnose yet.", evidence: [], confidence: "low", needs: "on_track" };

  const model = getModel();
  if (!model) return fallback();

  const exercises = new Map((await getExercises()).map((e) => [e.id, e]));
  const history = attempts
    .map((a) => {
      const ex = exercises.get(a.exerciseId);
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

  try {
    const res = await getOpenAI().responses.parse({
      model,
      instructions: DIAGNOSE_SYSTEM,
      input: `Student ${studentId}, ${attempts.length} attempts (oldest first):\n\n${history}`,
      text: { format: zodTextFormat(DiagnosisOutput, "student_diagnosis") },
    });
    const parsed = DiagnosisOutput.safeParse(res.output_parsed);
    if (parsed.success) {
      const diagnosis: StudentDiagnosis = { ...base, ...parsed.data };
      await saveDiagnosis(diagnosis); // /api/hint reads the latest one to aim hints
      return diagnosis;
    }
    console.warn("[diagnose] invalid model output:", parsed.error);
  } catch (err) {
    console.error("[diagnose] model call failed:", err);
  }
  return fallback();
}
