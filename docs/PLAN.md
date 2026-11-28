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
- [ ] Persisted in Supabase (works on Vercel, not only localhost) — code done (db.ts); Vercel run not verified
- [x] Dashboard grid shows live students/attempts within ~5s (polls /api/dashboard)
- [ ] docs/demo-checklist.md written and passing on the preview URL — written; not verified on preview

### CP2 — AI in the loop (target ~20:00)
- [x] /api/hint: server-side level, uses diagnosis, no-leak guard, correct-answer handling
- [ ] /api/classify called on every attempt; tags visible on dashboard — wired in /api/attempts, classifyAttempt still a STUB (stream 3)
- [x] Hint button wired in student app (Parsons); hintsUsed shown to teacher

### CP3 — teacher insight (target ~midnight)
- [ ] Find-the-bug and predict-output exercises — grading done, UI components missing (stream 1)
- [x] /api/diagnose over full history, cached; shown per student
- [ ] /api/patterns clusters + TeacherOptions, cached; accept/edit/dismiss UI — UI + decisions done; insights cache/refreshInsights STUB (stream 3/4)
- [ ] Teacher can create a session / generate exercise variants — API stubs only (streams 2/3/4)

### CP4 — demo-ready (feature freeze 3–4h before submission)
- [ ] Full demo on Vercel with 2–3 real phones
- [ ] scripts/eval-hints.ts + Claude vs Junie comparison logged in PROCESS.md
- [ ] PROCESS.md with reviewed/rejected agent output examples + screenshots
- [ ] README, pitch, rehearsed 5-min demo

## Parallel streams (from `base-v2`)
See `docs/PROTOCOL.md`, `docs/CONTRACTS.md`, `docs/streams/*.md`. Streams 1 student · 2 teacher · 3 AI ·
4 data/demo, then 5 integration. Run `/stream <n>`.

## Decisions log
- TypeScript web app over plugin/ACP agent (classroom-friendly, fastest to demo).
- Grading happens server-side; the client is never trusted for correct/hintsUsed.
- AI results (diagnose/patterns) cached; recompute only on new attempts, at most every 30s.

## Open questions / risks
- (agents: add here)
