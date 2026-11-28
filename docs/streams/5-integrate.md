# Stream 5 — Integration & freeze (run once, after streams 1–4 have PRs)

Branch: `integration` from latest `main`. Goal: one working, demo-ready `main`.

## Tasks
1. Read every stream log (`docs/streams/1..4`). Collect: requests for other streams, contract
   requests, needs-a-human items, known gaps. Summarize them for me before merging anything.
2. Merge in order **4 → 3 → 1 → 2** into `integration`. After each merge: resolve conflicts respecting
   file ownership (the owner's version wins in its own files), `pnpm install`, `pnpm lint && pnpm build`.
3. Fulfil cross-stream requests and contract requests. Update `docs/CONTRACTS.md` and `src/lib/types.ts`
   if needed. Remove every remaining `STUB(` that a stream has implemented; list any still left.
4. Verify end to end on `pnpm dev`: `pnpm reset:demo && pnpm seed:demo`, `pnpm eval:hints`, then simulate
   2 students via curl or a script → `/api/dashboard` shows them, insights refresh, an option decision is saved.
5. Update `docs/PLAN.md` checkboxes and `PROCESS.md` (add how the parallel protocol worked).
6. Commit and push, then tell me to: open the PR, check the Vercel preview with real phones using
   `docs/demo-checklist.md`, merge, and `git tag demo-v1 && git push origin demo-v1`.
   After that: feature freeze; bug fixes only.

## Log
- Status: ALL TASKS DONE (1–6). Branch `integration` pushed; PR to main pending (human).
### Done
- **T1 Logs read** — requests collected: mock-mode decisions (streams 2+3), null insights on fresh server
  (stream 2), PageProps/RouteProps TS errors (stream 1 → already fixed on the branches, build green),
  checklist wording (stream 4 → matches stream 2's UI: drawer, Refresh insights, Plan for tomorrow).
  No contract requests.
- **T2 Merges** — 4 → 3 → 1 → 2. Only conflict: `package.json` scripts (kept `seed:demo`, `reset:demo`,
  `eval:hints`). `pnpm install` + `pnpm lint && pnpm build` green after every merge.
- **T3 Requests** — `src/lib/db.ts`: mock mode keeps option decisions in memory (`getOptionDecisions`
  reads them, `decideOption` accept/dismiss/reset write them); mock `getInsights('DEMO42')` returns
  `mockSessionInsights` until a refresh saves real ones. CONTRACTS updated (STUB notes removed,
  `/api/classify` row matches the real route). `grep -rn "STUB(" src scripts` → none left.
- **T4 E2E** — mock mode (`pnpm start`, Supabase vars blanked): DEMO42 dashboard has insights on a fresh
  server; dismiss survives the next poll; join/attempt/classify/hint (es) OK. Real Supabase, throwaway
  session `ITEST` (`pnpm seed:demo --code ITEST`, then `reset:demo --code ITEST --drop`): 2 students join →
  4 attempts graded + tagged → dashboard shows both → forced refresh (model, ~20 s, 4 patterns, 3 options)
  → accept+edit persists → dismiss + refresh: not re-proposed, accepted carried forward. Pages
  `/`, `/play/ITEST`, `/teacher/ITEST`, `/teacher?session=ITEST`, `/teacher/new` → 200.
  `pnpm eval:hints`: all checks passed (guard 11/11, live 10/10 from the model, 0 fallbacks).
- **T5 Docs** — PLAN.md checkboxes, PROCESS.md "How integration went".
### Next
- Human: open PR `integration` → main, run the steps below, merge, tag `demo-v1`. Then feature freeze.
### Needs a human
- Run `supabase/migrations/20261128200000_insights_session_exercises.sql` in the Supabase SQL editor
  (insights table + sessions.exercise_ids). Until then insights live per server instance (fine locally,
  flaky across Vercel instances) and sessions play every library exercise.
- `pnpm reset:demo && pnpm seed:demo` on DEMO42 was NOT run (wipes live DEMO42 rows), so run it right before the demo.
- Vercel preview + real phones with `docs/demo-checklist.md`; QR scan; drag on touch (Parsons).
- PROCESS.md TODOs: agents table, Claude vs Junie comparison, screenshots.
- A stray `next-server` (PID 30898, started 23:05) was listening on :3457 from this repo. Not stopped, so check that it's yours.

