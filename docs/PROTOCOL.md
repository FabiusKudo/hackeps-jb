# Parallel work protocol (4 agents + 1 integration)

Four agents, one per teammate account, build in parallel from a common base. One final prompt
integrates. These rules keep merges clean and let any account take over a stream mid-way.

## Flow
1. **Stream 0 — base** (one person, ~15 min): freezes contracts, adds stubs for every new
   function/route/type so all streams compile from minute one. Merged to `main`, tagged `base-v2`.
2. **Streams 1–4 in parallel**, each on its own branch from `base-v2`:
   `stream/1-student`, `stream/2-teacher`, `stream/3-ai`, `stream/4-data-demo`.
3. **Stream 5 — integration** (one person, after all 4 PRs are open): merges in order 4 → 3 → 1 → 2,
   resolves, verifies, freezes.

Launch any stream with `/stream <n>`. Out of usage? Run `/handoff`, push, and someone else runs
`/stream <n>` on the same branch — it continues from the log.

## Rule 1 — File ownership
Only edit files your stream owns (listed in your `docs/streams/<n>-*.md`). Need a change elsewhere?
Write it under **Requests for other streams** in your log and work around it (fixture, adapter, TODO).

Shared files — ONLY streams 0 and 5 edit them:
`src/lib/types.ts`, `docs/CONTRACTS.md`, `docs/PLAN.md`, `CLAUDE.md`, existing files in `src/components/ui/`.

Allowed exceptions: adding NEW shadcn components (new files only), adding dependencies to
`package.json` (note them in your log; integration regenerates the lockfile).

## Rule 2 — Contracts are frozen
`docs/CONTRACTS.md` defines every cross-stream interface (types, lib functions, API routes, tables).
Implement what you provide exactly; consume others' interfaces exactly as written, even while they
are still stubs. Need something new? Put it in your own files, or log a **Contract request** and use
an additive workaround. Never rename or change a shared signature.
New types only one stream uses live in that stream's own files, not `types.ts`.

## Rule 3 — Your log is your memory
Your stream file has a **Log** section. Update it after every phase: what's done (with files),
what's next, blockers, requests. Write so a fresh agent on another account can continue cold.
Never edit another stream's file.

## Rule 4 — Commit small, push often, never merge
Commit after each phase with `stream<n>: <what>`. Push your branch after each phase (it's your backup
and the hand-off point). Open one PR to `main` when done. Do NOT merge, do NOT push to `main`,
do NOT merge `main` into your branch unless your log explains why.

## Rule 5 — Verify before claiming done
Every phase ends with `pnpm lint && pnpm build` passing plus the stream's acceptance checks.
Mark items done only when verified. If you can't verify something (needs phones, SQL, env vars),
say so in the log under **Needs a human**.

## Rule 6 — Save usage
Read only what you need. `/compact` between phases. No re-reading big files you already summarized.
Don't run OpenAI calls in loops while testing; use fixtures unless you're testing the AI itself.

## Secrets
Never print, paste or commit `.env.local` values. The OpenAI key is only for in-product models.
