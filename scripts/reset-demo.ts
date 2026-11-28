// Wipe a session's live data so the demo starts clean.
//   pnpm reset:demo                          clear DEMO42 (attempts, hints, diagnoses, decisions, students, insights)
//   pnpm reset:demo --code ABC123            same for another session
//   pnpm reset:demo --code ABC123 --drop     also delete the session row itself
// Exercises are shared across sessions and are never deleted here.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEMO_CODE } from "./seed-demo-data";

export function adminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set (.env.local)");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

const LIVE_TABLES = ["attempts", "hints", "diagnoses", "option_decisions", "insights", "students"];

export async function resetSession(db: SupabaseClient, code: string, opts: { drop?: boolean } = {}) {
  for (const table of LIVE_TABLES) {
    const { error, count } = await db.from(table).delete({ count: "exact" }).eq("session_code", code);
    if (error?.code === "PGRST205" || error?.code === "42P01") {
      console.log(`reset: ${table} table missing (migration not run), skipped`);
      continue;
    }
    if (error) throw new Error(`reset ${table}: ${error.message}`);
    console.log(`reset: deleted ${count ?? 0} ${table} rows for ${code}`);
  }
  if (opts.drop) {
    const { error, count } = await db.from("sessions").delete({ count: "exact" }).eq("code", code);
    if (error) throw new Error(`reset sessions: ${error.message}`);
    console.log(`reset: deleted ${count ?? 0} session row ${code}`);
  }
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (process.argv[1]?.endsWith("reset-demo.ts")) {
  const code = (arg("--code") ?? DEMO_CODE).toUpperCase();
  resetSession(adminClient(), code, { drop: process.argv.includes("--drop") }).catch((err: unknown) => {
    console.error("reset failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
