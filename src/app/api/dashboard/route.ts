import { getDashboard } from "@/lib/db";

// GET /api/dashboard?session=DEMO42 — polled by the teacher dashboard.
export async function GET(request: Request) {
  const session = new URL(request.url).searchParams.get("session");
  if (!session) return Response.json({ error: "missing session" }, { status: 400 });
  return Response.json(await getDashboard(session), {
    headers: { "Cache-Control": "no-store" },
  });
}
