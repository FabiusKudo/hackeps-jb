---
description: Save stream progress so another account or session can continue
---
Stop starting new work. Update the Log in your stream file so a fresh agent can continue cold:
- Status line (which phase, % done)
- Done (files + what works, verified or not)
- Next (concrete next steps, in order, with file names)
- Anything half-finished, and how to finish or revert it
- Requests, blockers, Needs a human
Then make sure `pnpm build` passes (or log exactly why not), commit `stream<n>: handoff`, push the branch,
and tell me the one command the next person runs: `/stream <n>`.
