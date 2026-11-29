import { z } from "zod";
import { generateExplainQuestion, generateHint } from "@/lib/ai/hints";
import { getExercise, getHintEvents, getHintsUsed, getLatestDiagnosis, recordHint } from "@/lib/db";
import { isCorrect } from "@/lib/grading";
import type { Hint } from "@/lib/types";

// Level is NOT taken from the client: it's derived from how many hints this student already used here.
// Unknown keys (e.g. a stale `level`) are stripped, not rejected.
const Body = z.object({
  exerciseId: z.string().min(1),
  studentId: z.string().min(1),
  sessionCode: z.string().min(1),
  answer: z.unknown(),
  language: z.string().max(40).optional(), // "ca" | "es" | "en" or a name like "Català"; defaults to English
});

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
  const { exerciseId, studentId, sessionCode, answer } = body.data;
  // Student's language: explicit body field (code or name), else the browser's first Accept-Language.
  const language = body.data.language ?? request.headers.get("accept-language")?.split(",")[0]?.trim() ?? undefined;

  const exercise = await getExercise(exerciseId);
  if (!exercise) return Response.json({ error: "exercise not found" }, { status: 404 });

  // Already correct → no fix-hint; ask them to explain. Not recorded as a hint used.
  if (isCorrect(exercise, answer)) {
    const used = await getHintsUsed(sessionCode, studentId, exerciseId);
    const text = await generateExplainQuestion({ exercise, answer, language });
    const hint: Hint = { level: 1, text };
    return Response.json(hint, { headers: { "x-hint-kind": "explain", "x-hints-used": String(used) } });
  }

  const [used, previous, diagnosis] = await Promise.all([
    getHintsUsed(sessionCode, studentId, exerciseId),
    getHintEvents(sessionCode, studentId, exerciseId),
    getLatestDiagnosis(sessionCode, studentId),
  ]);
  const level = Math.min(3, used + 1) as Hint["level"];

  const { hint, source, rejections } = await generateHint({
    exercise,
    answer,
    level,
    language,
    diagnosis,
    previousHints: previous.map((h) => h.text),
  });
  const hintsUsed = await recordHint({ sessionCode, studentId, exerciseId, ...hint });

  return Response.json(hint, {
    headers: {
      "x-hint-kind": "fix",
      "x-hint-source": source,
      "x-hint-rejections": String(rejections.length),
      "x-hints-used": String(hintsUsed),
      "x-hint-diagnosis": diagnosis ? "used" : "none",
    },
  });
}
