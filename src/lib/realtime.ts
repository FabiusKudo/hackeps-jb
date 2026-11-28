// Browser-side live updates for a session's attempts (Supabase Realtime, publishable key).
// Reads are allowed by the anon `select` policy on attempts; writes still go through the API routes.
// Without the public env vars this is a no-op, so callers keep working on polling alone.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Attempt } from "@/lib/types";
import { attemptFromRow, type AttemptRow } from "@/lib/db-mapping";

let client: SupabaseClient | null | undefined;

function browserClient(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    console.info("[realtime] NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY not set: live updates off.");
    client = null;
    return client;
  }
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

export type AttemptHandlers = {
  onInsert?: (attempt: Attempt) => void; // a student submitted an answer
  onUpdate?: (attempt: Attempt) => void; // e.g. /api/classify tagged a misconception
};

// Subscribes to INSERT and UPDATE on attempts for one session. Returns an unsubscribe function.
export function subscribeToAttempts(sessionCode: string, { onInsert, onUpdate }: AttemptHandlers): () => void {
  const sb = browserClient();
  if (!sb) return () => {};
  const code = sessionCode.toUpperCase();
  const filter = `session_code=eq.${code}`;

  const channel = sb
    .channel(`attempts:${code}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "attempts", filter }, (payload) =>
      onInsert?.(attemptFromRow(payload.new as AttemptRow)),
    )
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "attempts", filter }, (payload) =>
      onUpdate?.(attemptFromRow(payload.new as AttemptRow)),
    )
    .subscribe();

  return () => {
    void sb.removeChannel(channel);
  };
}
