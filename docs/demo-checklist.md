# Checkpoint 1: manual demo checklist

Goal: a student joins `/play/DEMO42`, submits a Parsons attempt, it is saved in Supabase, and the
teacher dashboard shows that student and attempt within about 5 s, **on the Vercel deployment**.

## One-time setup

- [ ] Supabase SQL editor: run `supabase/migrations/20261128164906_init.sql` and `20261128170300_grants.sql`
      (already applied on the team project), then `20261128190000_sessions_students_hints_diagnoses.sql`.
      All of them are safe to re-run.
- [ ] Optional: `pnpm seed` loads the demo class (7 students, 23 attempts; off_by_one is the top pattern). `pnpm seed --reset` wipes DEMO42 (including live joins) and reloads it between rehearsals.
- [ ] Vercel → Project → Settings → Environment Variables (Production + Preview):
      `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (live push to the dashboard), `SUPABASE_SECRET_KEY`, `OPENAI_API_KEY`, `OPENAI_MODEL`. Redeploy after adding them.
- [ ] Smoke test from a laptop: `node scripts/simulate-class.mjs https://<app>.vercel.app DEMO42` ends with `OK`.

## Live run (laptop + 2 phones)

1. [ ] Laptop: open `https://<app>.vercel.app/teacher?session=DEMO42`. The header says **Live**, and the mock students show.
2. [ ] Phone 1: open `https://<app>.vercel.app/play/DEMO42`, enter the name **Alex**, then tap Start.
   - [ ] Within about 5 s, the laptop shows an **Alex** card saying "Joined, no answers yet."
3. [ ] Phone 2: open `/play/DEMO42` and enter the name **Sam**. Within about 5 s, a **Sam** card appears.
4. [ ] Phone 1 (Alex): put `total = 0` below the `for` line, then tap Check. The phone shows it's wrong.
   - [ ] Within about 5 s, Alex shows 0/1 correct ("Working on …").
5. [ ] Phone 1 (Alex): ask for a hint. The phone shows a question, not the answer. Fix the order and tap Check. The phone shows 🎉.
   - [ ] Alex shows 1/2 correct, "Solved …", with the hint counted.
6. [ ] Phone 2 (Sam): submit two different wrong orders.
   - [ ] Sam turns **Needs support**: "2 wrong answers in a row …".
7. [ ] Phone 1: reload and join again as **alex** (lower case). The laptop still shows one Alex card, not two.
8. [ ] Supabase → Table editor: `students` has Alex and Sam under DEMO42. `attempts` has their 4 rows. `hints` has Alex's hint.

## If something goes wrong

- Header says "Connection lost": `/api/dashboard` is failing. Check the Vercel function logs. A `db.*` error
  there usually means a missing env var or a migration that wasn't run.
- The phone says "No class with code …": the `sessions` row is missing. Re-run the 2026-11-28 19:00 migration.
- Locally, the warning `[db] … using read-only mocks` means `.env.local` has no Supabase keys, so nothing is saved.
