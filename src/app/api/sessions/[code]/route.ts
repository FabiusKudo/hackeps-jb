import { getSession, getSessionExercises } from "@/lib/db";

// GET /api/sessions/CODE — what a student plays: { session, exercises } in session order. 404 if unknown.
export async function GET(_request: Request, ctx: RouteContext<"/api/sessions/[code]">) {
  const code = (await ctx.params).code.trim().toUpperCase();
  try {
    const session = await getSession(code);
    if (!session) return Response.json({ error: `No class with code ${code}` }, { status: 404 });
    const exercises = await getSessionExercises(session.code);
    return Response.json({ session, exercises }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[api/sessions/code]", err);
    return Response.json({ error: "could not load session" }, { status: 500 });
  }
}
