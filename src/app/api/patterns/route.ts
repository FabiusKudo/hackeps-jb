import { z } from "zod";
import { refreshInsights } from "@/lib/ai/insights";

const Body = z.object({ sessionCode: z.string().trim().min(1) });

// Thin wrapper over the insights loop (throttled, cached). Prefer POST /api/insights/refresh.
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "invalid body", details: z.flattenError(body.error) }, { status: 400 });
  }
  try {
    const { patterns, options } = await refreshInsights(body.data.sessionCode);
    return Response.json({ patterns, options });
  } catch (err) {
    console.error("[api/patterns]", err);
    return Response.json({ error: "could not compute patterns" }, { status: 500 });
  }
}
