import { z } from "zod";
import { classifyAttempt } from "@/lib/ai/insights";
import { getExercise } from "@/lib/db";
import { isCorrect } from "@/lib/grading";

const Body = z.object({ exerciseId: z.string().min(1), answer: z.unknown() });

// POST /api/classify — tag a (hypothetical) answer. In-app code calls classifyAttempt directly;
// this route is for debugging and the eval scripts. Correct answers come back untagged.
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "invalid body", details: z.flattenError(body.error) }, { status: 400 });
  }
  const exercise = await getExercise(body.data.exerciseId);
  if (!exercise) return Response.json({ error: "exercise not found" }, { status: 404 });
  try {
    const { answer } = body.data;
    const correct = isCorrect(exercise, answer);
    const result = await classifyAttempt(
      { id: "adhoc", exerciseId: exercise.id, studentId: "adhoc", sessionCode: "adhoc", answer, correct, hintsUsed: 0, createdAt: new Date().toISOString() },
      exercise,
    );
    return Response.json({ correct, ...result });
  } catch (err) {
    console.error("[api/classify]", err);
    return Response.json({ error: "could not classify" }, { status: 500 });
  }
}
