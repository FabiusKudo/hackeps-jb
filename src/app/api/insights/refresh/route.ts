import { z } from "zod";
import { getLastRunMeta, refreshInsights } from "@/lib/ai/insights";

const Body = z.object({ sessionCode: z.string().trim().min(1), force: z.boolean().optional() });

// POST /api/insights/refresh — recompute (throttled unless force) and return the cached SessionInsights.
// x-insights-* headers say whether the pipeline ran and what it did (cache hit → x-insights-ran: false).
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "invalid body", details: z.flattenError(body.error) }, { status: 400 });
  }
  try {
    const startedAt = Date.now();
    const insights = await refreshInsights(body.data.sessionCode, { force: body.data.force });
    const meta = getLastRunMeta(body.data.sessionCode);
    const ran = Boolean(meta) && Date.parse(insights.updatedAt) >= startedAt;
    const headers: Record<string, string> = { "x-insights-ran": String(ran) };
    if (ran && meta) {
      headers["x-insights-classified"] = String(meta.classified);
      headers["x-insights-rediagnosed"] = meta.rediagnosed.join(",") || "none";
      headers["x-insights-patterns-source"] = meta.patternsSource;
      headers["x-insights-ms"] = String(meta.ms);
    }
    return Response.json(insights, { headers });
  } catch (err) {
    console.error("[api/insights/refresh]", err);
    return Response.json({ error: "could not refresh insights" }, { status: 500 });
  }
}
