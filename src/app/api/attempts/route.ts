import { z } from "zod";
import { getExercise, getHintsUsed, submitAttempt } from "@/lib/db";
import { isCorrect } from "@/lib/grade";

// The client sends only what the student did. `correct` and `hintsUsed` are computed here,
// so they can't be faked from the browser. Unknown keys (e.g. a client `correct`) are stripped.
const Body = z.object({
  exerciseId: z.string().min(1),
  studentId: z.string().min(1),
  sessionCode: z.string().min(1),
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
      { error: "invalid body", details: z.flattenError(body.error), issues: body.error.issues },
      { status: 400 },
    );
  }
  const { exerciseId, studentId, sessionCode, answer, studentName } = body.data;

  const exercise = await getExercise(exerciseId);
  if (!exercise) return Response.json({ error: "exercise not found" }, { status: 404 });

  const attempt = await submitAttempt(
    {
      exerciseId,
      studentId,
      sessionCode,
      answer,
      correct: isCorrect(exercise, answer),
      hintsUsed: await getHintsUsed(sessionCode, studentId, exerciseId),
    },
    studentName,
  );

  // TODO(classify): /api/classify is still a stub. Once a real classifyAttempt(exercise, attempt) exists in
  // src/lib/ai, call it here for wrong attempts and persist the tag with setAttemptMisconception(attempt.id, tag)
  // (best-effort: never fail the submission because classification failed).

  return Response.json(attempt, { status: 201 });
}
