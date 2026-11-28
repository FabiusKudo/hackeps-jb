import { getDashboard } from "@/lib/db";

// GET /api/dashboard?session=DEMO42 — polled by the teacher dashboard (every few seconds).
// Reads the DB and the cached insights only: this route NEVER calls OpenAI (refreshInsights runs
// after attempts, in /api/attempts, and on demand in /api/insights/refresh).
export async function GET(request: Request) {
  const session = new URL(request.url).searchParams.get("session")?.trim().toUpperCase();
  if (!session) {
    return Response.json({ error: "invalid query", details: { session: ["required"] } }, { status: 400 });
  }
  try {
    return Response.json(await getDashboard(session), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[api/dashboard]", err);
    return Response.json({ error: "could not load dashboard" }, { status: 500 });
  }
}
