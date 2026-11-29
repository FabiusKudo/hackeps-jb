# Team plan & status (living document — agents: keep the checkboxes current)

## Product
Web app (Next.js + Supabase + OpenAI). Teacher runs a session; students join with a code and solve
no-code exercises (Parsons, find-the-bug, predict-output) with progressive Socratic hints. AI diagnoses
each student over their attempt history, clusters misconceptions across the class, and offers the
teacher 2–3 options for tomorrow (reframe, warm-up, pairing) — teacher accepts/edits/dismisses.

## Roles
| Person | Area | Files |
|---|---|---|
| A (noi-leistner) | Student app | src/app/(student), src/components/exercises |
| B | Teacher dashboard | src/app/(teacher), src/components/dashboard |
| C (Fabius) | AI layer | src/app/api/{hint,classify,diagnose,patterns}, src/lib/ai, owns types.ts |
| D | Data, realtime, pitch | src/lib/db.ts, supabase/, PROCESS.md |

Touching another person's area: say so in the summary and tell them before merging.

## Checkpoints
### CP1 — live loop (target ~18:00 Sat)
- [x] Student joins /play/<code> with a name
- [x] Parsons attempt graded server-side via POST /api/attempts
- [x] Persisted in Supabase — verified at integration on local `pnpm start` against real Supabase; Vercel preview still to check
- [x] Dashboard grid shows live students/attempts within ~5s (polls /api/dashboard)
- [ ] docs/demo-checklist.md written and passing on the preview URL — written; not yet run on the preview

### CP2 — AI in the loop (target ~20:00)
- [x] /api/hint: server-side level, uses diagnosis, no-leak guard, correct-answer handling
- [x] /api/classify called on every attempt; tags visible on dashboard (rule-based guess + model, stream 3)
- [x] Hint button wired in student app (Parsons); hintsUsed shown to teacher

### CP3 — teacher insight (target ~midnight)
- [x] Find-the-bug and predict-output exercises (stream 1)
- [x] /api/diagnose over full history, cached; shown per student
- [x] /api/patterns clusters + TeacherOptions, cached; accept/edit/dismiss UI; decision memory (dismissed not re-suggested, accepted carried)
- [x] Teacher can create a session / generate exercise variants (`/teacher/new`, drafts need approval)

### CP4 — demo-ready (feature freeze 3–4h before submission)
- [ ] Full demo on Vercel with 2–3 real phones
- [ ] scripts/eval-hints.ts ✅ (11/11 guard, 10/10 live) + Claude vs Junie comparison logged in PROCESS.md (TODO)
- [ ] PROCESS.md with reviewed/rejected agent output examples + screenshots
- [ ] README ✅, pitch ✅, rehearsed 5-min demo

## Parallel streams (from `base-v2`)
See `docs/PROTOCOL.md`, `docs/CONTRACTS.md`, `docs/streams/*.md`. Streams 1 student · 2 teacher · 3 AI ·
4 data/demo, then 5 integration. Run `/stream <n>`.

## Decisions log
- TypeScript web app over plugin/ACP agent (classroom-friendly, fastest to demo).
- Grading happens server-side; the client is never trusted for correct/hintsUsed.
- AI results (diagnose/patterns) cached; recompute only on new attempts, at most every 30s.

## Open questions / risks
- (agents: add here)
