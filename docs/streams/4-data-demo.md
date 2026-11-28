# Stream 4 — Data, API plumbing & demo (account: D)

Branch: `stream/4-data-demo` from `base-v2`.

## Owns
`src/lib/db*.ts`, `src/app/api/{attempts,dashboard,sessions,options}/**`, `supabase/**`, `scripts/seed*.ts`,
`docs/demo-checklist.md`, `docs/pitch.md`, `PROCESS.md`, `README.md`

## Consumes
`gradeAttempt` (stream 1), `classifyAttempt` / `refreshInsights` (stream 3) — may still be stubs.

## Goal
Everything persists in Supabase and works on Vercel; the demo is scripted and the story is ready.
Judging focus: it actually runs (criterion 1), process (criterion 5), presentation (criterion 6).

## Phases
1. **Schema**: `supabase/migrations/002_*.sql` for the contract tables (insights, option_decisions,
   session exercises). Don't run it — log it under Needs a human.
2. **db.ts**: implement every contract function against Supabase (server-only, secret key), same
   signatures; keep the mock fallback when env vars are missing.
3. **Routes**: `/api/attempts` (grade → save → await classify → `after(() => refreshInsights(code))`),
   `/api/dashboard` (DashboardPayload from DB + cached insights, NEVER calls OpenAI), `/api/sessions*`,
   `/api/options/decision`. Zod everywhere, error format per CONTRACTS.
4. **Demo data**: `scripts/seed-demo.ts` creates session DEMO with ~20 students and realistic histories
   hitting 3 misconceptions (assign_vs_compare, off_by_one, list_aliasing), some strong students, some
   stuck; `scripts/reset-demo.ts`. `pnpm seed:demo`, `pnpm reset:demo`.
5. **Story**: `docs/demo-checklist.md` (laptop + 2–3 phones, step by step, expected result per step);
   `README.md` (what it is, how it teaches without solving, architecture mermaid diagram, setup);
   `PROCESS.md` skeleton (sections: agents used, parallel streams protocol, reviewed/rejected outputs,
   Claude vs Junie comparison, screenshots) — ask teammates to fill their parts; `docs/pitch.md`:
   5-minute script mapped to the 6 judging criteria.

## Acceptance
- On a Vercel preview: attempts persist, dashboard reflects them within 5s, reload keeps data.
- `/api/dashboard` makes zero OpenAI calls.
- `pnpm lint && pnpm build` pass.

## Log
- Status: phases 1–2 done
### Done
- **P1 Schema** — `supabase/migrations/20261128200000_insights_session_exercises.sql` (timestamp name to keep
  CLI order after the existing migrations, instead of `002_*`): `sessions.exercise_ids text[]`, `insights`
  table (session_code pk, data jsonb, based_on_attempt_count, updated_at), index on option_decisions,
  demo exercise `ex-findbug-count-tens` (`count == count + 1`, assign_vs_compare), DEMO42 exercise order.
- **P2 db.ts** — `getSession`/`createSession`/`addExerciseToSession`/`saveInsights`/`getInsights` now hit
  Supabase. No in-memory state when Supabase is configured and migrated. If the migration hasn't run
  (PG 42P01/42703, PostgREST PGRST204/205) they warn once and fall back (insights in memory; sessions
  without a list play every library exercise). Mock mode (no env vars) unchanged. `createSession`
  retries on join-code collision.
### Next
- P3 routes: uniform error format (400 `{error, details}`, 404, 500 generic), code upper-casing, try/catch.
### Requests for other streams
### Needs a human
- Run `supabase/migrations/20261128200000_insights_session_exercises.sql` in the Supabase SQL editor
  (idempotent). Until then insights aren't shared across Vercel instances.
