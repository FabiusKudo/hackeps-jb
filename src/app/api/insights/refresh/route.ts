import { z } from "zod";
import { refreshInsights } from "@/lib/ai/insights";

const Body = z.object({ sessionCode: z.string().trim().min(1), force: z.boolean().optional() });

// POST /api/insights/refresh — recompute (throttled unless force) and return the cached SessionInsights.
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "invalid body", details: z.flattenError(body.error) }, { status: 400 });
  }
  try {
    return Response.json(await refreshInsights(body.data.sessionCode, { force: body.data.force }));
  } catch (err) {
    console.error("[api/insights/refresh]", err);
    return Response.json({ error: "could not refresh insights" }, { status: 500 });
  }
}
