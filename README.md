# Debug the Class (HackEPS 2026 · JetBrains "No code / Low code")

A classroom tool that teaches programming **without students writing code from scratch**, and gives
the **teacher** a read on the class they wouldn't have otherwise.

- **Students** (phones, `/play/<CODE>`) solve three kinds of reading-first exercises:
  **Parsons** (put the lines in order), **Find the bug** (tap the line that causes it) and
  **Predict the output**. Wrong answers get Socratic hints in Spanish, Catalan or English.
- **Teachers** (laptop/projector, `/teacher`) create a session, approve AI-generated exercise variants,
  and watch a live dashboard: who needs support or a challenge, which misconceptions repeat across
  the class, and 2–3 options for what to do next. The teacher picks. The AI never acts on its own.

## How it teaches without solving

| For the student | For the teacher |
|---|---|
| Hints are questions (level 1 = vague, 3 = strong nudge), **never** the corrected line or the output. Every student-facing prompt says so, and a server-side guard rejects and regenerates any hint that leaks the answer. | The dashboard shows **evidence** (attempts, hypotheses with confidence, "possible" wording), not verdicts. |
| A correct answer doesn't end the exercise: the student is asked to *explain why* it works. | Options ("re-explain range() with a 3-item list", "pair Ana with Jordi") are suggestions with a rationale. Accept, edit or dismiss them. Nothing is applied automatically. |
| The hint level is computed on the server from hints already used, so students can't skip straight to the strongest hint. | Generated exercises are **drafts** until the teacher approves (and can edit) them. |

## AI in the loop (multi-step, with memory)

```mermaid
flowchart LR
  S[Student phone] -- answer --> A[/POST /api/attempts/]
  A --> G[gradeAttempt<br/>deterministic]
  G --> DB[(Supabase<br/>attempts · hints · diagnoses<br/>insights · option_decisions)]
  A -- wrong --> C[classifyAttempt<br/>fixed taxonomy]
  C --> DB
  A -. after response .-> R[refreshInsights<br/>throttled]
  R --> D[diagnoseStudent<br/>reads full history +<br/>previous diagnosis]
  R --> P[findClassPatterns<br/>cluster across students]
  P --> O[Teacher options<br/>shaped by past decisions]
  D & P & O --> DB
  S -- hint? --> H[/POST /api/hint/]
  H -- level from history,<br/>aimed by diagnosis --> S
  T[Teacher dashboard] -- poll 5s --> Dash[/GET /api/dashboard/<br/>DB + cache only, no OpenAI/]
  Dash --> DB
  T -- accept / edit / dismiss --> Opt[/POST /api/options/]
  Opt --> DB
```

- **Student diagnosis agent**: reasons over the student's whole attempt history and their previous
  diagnosis (memory in `diagnoses`) to say *why* they're stuck: hypothesis, evidence, confidence, needs.
- **Class pattern agent**: groups tagged misconceptions across all students (e.g. 7 students on
  `off_by_one`, 5 on `assign_vs_compare`) with example attempts.
- **Teacher briefing**: turns patterns into 2–3 options with stable ids. Accepted or dismissed options
  are remembered (`option_decisions`) and fed back, so dismissed ideas aren't suggested again.
- The dashboard **never calls OpenAI**. It reads the cached `insights` row that `refreshInsights`
  writes after attempts (throttled to at most once per 30 s, and only when new attempts arrived).

## Stack

Next.js 16 (App Router) · TypeScript strict · Tailwind + shadcn/ui · Supabase Postgres · OpenAI
(`openai` npm, server-side only) · Vercel · pnpm.

```
src/app/(student)/play/[sessionCode]   student flow (mobile-first)
src/app/(teacher)/teacher              create session, live dashboard
src/app/api/*                          route handlers (contracts: docs/CONTRACTS.md)
src/lib/db.ts                          all data access (Supabase, mock fallback without env)
src/lib/ai/*                           hints, classify, diagnose, patterns, generate, prompts
supabase/migrations                    schema
scripts/seed-demo*.ts, reset-demo.ts   demo class
```

## Setup

```bash
pnpm install
# create .env.local with the variables below (never commit it)
pnpm dev                     # http://localhost:3000
```

| Variable | Used for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SECRET_KEY` | server-only key (route handlers, scripts). Never exposed to the client |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | in-product models only (hints, diagnosis, patterns, generation) |

Without Supabase variables the app runs on the fixtures in `src/mocks` (writes aren't saved). Without
OpenAI variables the AI falls back to rule-based tags and safe fixed hints. The demo can't crash on a
missing key.

**Database**: run the files in `supabase/migrations/` in order (Supabase SQL editor or `supabase db push`).
All of them are idempotent.

**Demo class**:
```bash
pnpm seed:demo            # DEMO42: 20 students, 79 attempts, 3 misconception clusters, cached insights
pnpm seed:demo --code X   # rehearsal copy under another code
pnpm reset:demo           # wipe DEMO42's live data (add --code X --drop for another session)
```
Then open `/teacher?session=DEMO42` (teacher) and `/play/DEMO42` (students). Step-by-step script:
[`docs/demo-checklist.md`](docs/demo-checklist.md). Pitch: [`docs/pitch.md`](docs/pitch.md).

## How it was built

Five parallel agent streams in JetBrains Air (Claude Code, Junie), one per area, coordinated by
frozen contracts ([`docs/PROTOCOL.md`](docs/PROTOCOL.md), [`docs/CONTRACTS.md`](docs/CONTRACTS.md)).
Humans reviewed every diff. What we redirected, rejected and compared is in [`PROCESS.md`](PROCESS.md).
