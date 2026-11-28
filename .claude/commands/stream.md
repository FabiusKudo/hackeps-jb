---
description: Run or resume a parallel work stream (0–5) following the team protocol
---
You are running stream $ARGUMENTS.

1. Read `docs/PROTOCOL.md`, `docs/CONTRACTS.md` and your stream file `docs/streams/$ARGUMENTS-*.md`.
   Skim `CLAUDE.md` and `docs/BRIEF.md` if you haven't.
2. Check the branch: you must be on the stream's branch (create it from `base-v2` if it doesn't exist —
   streams 0 and 5 branch from `main`). Run `git pull` on it in case another account worked on it.
3. Read your Log. If phases are already done, continue from **Next** — don't redo work.
4. Briefly show me your plan for the next phase, then work phase by phase: implement → verify
   (`pnpm lint && pnpm build` + acceptance checks) → update your Log → commit `stream$ARGUMENTS: ...` →
   push your branch. `/compact` between phases if the context gets long.
5. Stay inside your owned files. Anything else goes under "Requests for other streams".
6. When all phases are done: final log update, push, and give me the PR title + description to paste.
