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
- Status: not started
