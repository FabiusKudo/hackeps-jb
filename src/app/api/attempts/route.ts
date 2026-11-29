import { after } from "next/server";
import { z } from "zod";
import { classifyAttempt, refreshInsights } from "@/lib/ai/insights";
import { getExercise, getHintsUsed, setAttemptMisconception, submitAttempt } from "@/lib/db";
import { gradeAttempt } from "@/lib/grading";

// The client sends only what the student did. `correct` and `hintsUsed` are computed here,
// so they can't be faked from the browser. Unknown keys (e.g. a client `correct`) are stripped.
const Body = z.object({
  exerciseId: z.string().min(1),
  studentId: z.string().min(1),
  sessionCode: z.string().trim().min(1).max(32).transform((s) => s.toUpperCase()),
  answer: z.unknown().refine((v) => v !== undefined && v !== null, "answer is required"),
  studentName: z.string().trim().min(1).max(60).optional(), // display name for the dashboard
});

// POST /api/attempts — record a student's answer. Returns the saved Attempt (201).
export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }
  const body = Body.safeParse(json);
  if (!body.success) {
    return Response.json(
      { error: "invalid body", details: z.flattenError(body.error) },
      { status: 400 },
    );
  }
  try {
    return await record(body.data);
  } catch (err) {
    console.error("[api/attempts]", err);
    return Response.json({ error: "could not save attempt" }, { status: 500 });
  }
}

async function record({ exerciseId, studentId, sessionCode, answer, studentName }: z.infer<typeof Body>) {
  const exercise = await getExercise(exerciseId);
  if (!exercise) return Response.json({ error: "exercise not found" }, { status: 404 });

  const attempt = await submitAttempt(
    {
      exerciseId,
      studentId,
      sessionCode,
      answer,
      correct: gradeAttempt(exercise, answer).correct,
      hintsUsed: await getHintsUsed(sessionCode, studentId, exerciseId),
    },
    studentName,
  );

  // Tag wrong attempts (best-effort: never fail the submission because classification failed).
  let saved = attempt;
  if (!attempt.correct) {
    try {
      const { misconception } = await classifyAttempt(attempt, exercise);
      if (misconception) {
        await setAttemptMisconception(attempt.id, misconception);
        saved = { ...attempt, misconception };
      }
    } catch (err) {
      console.error("[api/attempts] classify failed:", err);
    }
  }

  // Throttled inside refreshInsights; runs after the response so the student never waits on it.
  after(() => refreshInsights(sessionCode).catch((err) => console.error("[api/attempts] refreshInsights:", err)));

  return Response.json(saved, { status: 201 });
}
