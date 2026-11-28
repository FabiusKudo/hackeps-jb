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
- Status: all phases done (PR ready)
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
- **P3 Routes** — all stream-4 routes (`attempts`, `dashboard`, `join`, `options`, `sessions`,
  `sessions/[code]`, `sessions/[code]/exercises`): 400 `{error, details}` (zod flattenError), 404 unknown
  ids, 500 generic + server log; session codes trimmed + upper-cased. `/api/sessions` rejects unknown
  exerciseIds; `/api/sessions/[code]/exercises` rejects drafts without an answer key (find_bug bugLine,
  predict expectedOutput). `/api/dashboard` imports only `db.ts` → zero OpenAI calls.
  Decision route stays `POST /api/options` (CONTRACTS wins over the stream file's `/options/decision`).
  Verified with `pnpm start` against the real Supabase (migration NOT run → fallbacks hit, all OK):
  create session → ordered exercises → join (lower-case code) → 2 attempts graded → approve exercise →
  appended → dashboard shows the student, 2 recent attempts, insights cache.
- **P4 Demo data** — `scripts/seed-demo-data.ts` (pure: 20 students, 4 exercises incl. new
  `ex-findbug-count-tens`, 79 attempts over the last 25 min, 9 diagnoses, cached insights with 3
  options whose ids follow stream 3's `optionId()`), `scripts/seed-demo.ts` (`pnpm seed:demo [--code X]`:
  reset + insert; `--code` = rehearsal copy with prefixed ids), `scripts/reset-demo.ts`
  (`pnpm reset:demo [--code X] [--drop]`). Patterns: off_by_one×7, assign_vs_compare×5,
  copy_vs_reference×5 (stream 3's taxonomy name for "list_aliasing"). Builder throws if a tagged answer
  grades correct (or vice versa). Verified: seeded `S4TEST` on real Supabase → dashboard 20 cards
  (9 support / 7 on_track / 4 challenge), 3 patterns, then removed it. Test session `ZCKYGM` removed.
  Old `scripts/seed.ts` / `demo-class.ts` left as-is (`pnpm seed`); `seed:demo` supersedes them.
- **P5 Story** — `README.md` (what/why, "teaches without solving" table, mermaid AI loop, setup, demo
  commands), `docs/demo-checklist.md` (setup T–30 + 13-step live script with expected results, fallbacks),
  `docs/pitch.md` (5 min mapped to the 6 criteria + Q&A), `PROCESS.md` restructured into sections
  (agents, streams protocol, reviewed/rejected (existing entries kept verbatim + stream 4 entry),
  Claude vs Junie, screenshots) with TODOs for teammates.
### Next
- Nothing in stream 4. For stream 5: run the migration, `pnpm seed:demo`, then the Vercel acceptance check.
### Requests for other streams
- Teammates: fill the TODOs in `PROCESS.md` (agents used per stream, Claude vs Junie comparison, screenshots).
- Stream 2: demo checklist steps 2/9/10/13 assume the drawer, "Refresh insights" and "Plan for tomorrow"
  from your phases 3–4. Adjust the checklist wording at integration if the UI differs.
- Stream 5: `package.json` gained scripts `seed:demo`, `reset:demo` (no new deps).
### Needs a human
- Run `supabase/migrations/20261128200000_insights_session_exercises.sql` in the Supabase SQL editor
  (idempotent). Until then insights aren't shared across Vercel instances.
- Vercel acceptance (attempts persist, dashboard within 5 s, reload keeps data) was verified on a local
  `pnpm start` against the real Supabase, not on a Vercel preview. Re-check on the preview after integration.
- `pnpm seed:demo` on DEMO42 was NOT run: it wipes DEMO42's live rows in the shared DB. Run it (after the
  migration) right before the demo / when the team agrees.
