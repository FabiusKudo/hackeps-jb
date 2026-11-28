# CLAUDE.md — HackEPS 2026 · JetBrains challenge

Read docs/BRIEF.md and docs/PLAN.md before planning.

## What we're building
A classroom tool that teaches programming WITHOUT students writing code from scratch.
- **Students** solve: Parsons problems (reorder code lines), "find the bug", "predict the output".
- **AI hints** guide with questions — they NEVER reveal the solution or corrected code.
- **Teachers** create/generate exercises and watch a live class dashboard: who's stuck,
  clustered common mistakes, and AI suggestions for re-explaining a concept.

Judging (in priority order): 1) runs end-to-end and teaches a real concept · 2) UX usable by a real
student/teacher, clear feedback · 3) pedagogical originality, AI's role in the loop · 4) technical depth
BEYOND single-shot (memory, multi-step diagnosis, cross-student patterns) · 5) agentic dev process in
JetBrains Air, humans reviewing/steering · 6) demo.

Design principle: never do the task for the student OR the teacher. Students get guidance, not fixes.
Teachers get evidence and options ("a read on their class"), not decisions made for them.

## AI architecture (multi-turn, not single-shot)
- **Student diagnosis agent**: reasons over a student's attempt history (memory in DB), not just the
  latest answer → "why is this student stuck?" (hypothesis + evidence), drives hint level.
- **Class pattern agent**: periodically aggregates misconceptions across all students in a session →
  clusters, counts, example attempts.
- **Teacher briefing**: turns patterns into 2–3 options for "what to do in class tomorrow"
  (reframe X, warm-up exercise Y, pair students A+B) — teacher picks/edits; AI never auto-applies.
- The provided OpenAI key is ONLY for these in-product models. Never for coding assistance.

## Stack
- Next.js (App Router) + TypeScript (strict) + Tailwind + shadcn/ui
- Supabase (Postgres + Realtime for the live dashboard)
- OpenAI via the `openai` npm package — **server-side only** (route handlers / server actions)
- Deploy: Vercel
- Package manager: pnpm

## Structure
```
src/
  app/
    (student)/play/[sessionCode]/     # student flow, mobile-first
    (teacher)/teacher/                # dashboard, exercise editor
    api/hint/route.ts                 # POST: hint for an attempt
    api/classify/route.ts             # POST: tag an attempt's misconception
    api/diagnose/route.ts             # POST: student diagnosis over attempt history
    api/patterns/route.ts             # POST: cross-student patterns + teacher briefing options
    api/generate/route.ts             # POST: generate exercise variants
  components/exercises/               # ParsonsExercise, FindBugExercise, PredictOutputExercise
  components/dashboard/
  lib/types.ts                        # SHARED CONTRACT — change only via a PR the team sees
  lib/ai/prompts.ts                   # all system prompts live here
  lib/ai/client.ts
  lib/db.ts
  mocks/                              # fake exercises/attempts so UI never waits on backend
```

## Core types (src/lib/types.ts)
```ts
type ExerciseKind = "parsons" | "find_bug" | "predict_output";

interface Exercise {
  id: string; kind: ExerciseKind; title: string; concept: string; // e.g. "loops", "equality"
  language: "python" | "javascript";
  lines: string[];            // parsons: correct order; find_bug/predict: the code
  bugLine?: number;           // find_bug
  expectedOutput?: string;    // predict_output
}

interface Attempt {
  id: string; exerciseId: string; studentId: string; sessionCode: string;
  answer: unknown; correct: boolean; hintsUsed: number;
  misconception?: string;     // set by /api/classify, e.g. "off_by_one", "assign_vs_compare"
  createdAt: string;
}

interface Hint { level: 1 | 2 | 3; text: string } // 1 = vague question, 3 = strong nudge, never the answer

interface StudentDiagnosis {
  studentId: string; sessionCode: string;
  hypothesis: string;          // e.g. "treats = as comparison"
  evidence: string[];          // attempt ids / short quotes
  confidence: "low" | "medium" | "high";
  needs: "support" | "challenge" | "on_track";
  updatedAt: string;
}

interface ClassPattern {
  sessionCode: string; misconception: string; concept: string;
  studentIds: string[]; exampleAttemptIds: string[];
}

interface TeacherOption {      // suggestions only — teacher decides
  title: string; rationale: string;
  kind: "reframe" | "warmup_exercise" | "pairing" | "check_in";
  targetStudentIds?: string[];
}
```

## Rules
- Hints: Socratic, progressive, in the student's language; never output corrected code or the answer.
  Every prompt that talks to students must include that rule. Validate outputs server-side.
- Never expose `OPENAI_API_KEY` to the client. Never commit `.env.local`.
- Use structured outputs (JSON schema) for classify/generate; parse with zod.
- Build against `src/mocks` first; swap to real data behind the same function signatures.
- Keep components small; no premature abstraction. Hackathon > perfection, but it must not crash in the demo.
- Run `pnpm lint && pnpm build` before pushing to main.

## Agentic workflow (judged)
- Do coding work through agents in JetBrains Air; review every diff before accepting. Reject/redirect
  bad output and note it in PROCESS.md (date, agent, task, what you changed and why).
- Multi-agent: different agents on different areas; for tricky tasks, give the same task to two agents
  (e.g. Claude vs Junie Lite) and record which result was kept and why.

## Git
- Branches: `feat/<area>-<thing>`; small PRs; merge to main at least every 1–2 h.
- Don't edit another person's area without telling them. `lib/types.ts` changes = announce in team chat.