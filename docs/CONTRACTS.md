# Contracts (frozen after stream 0)

Proposed by planning; **stream 0 reconciles this file with the actual code on `main`** (existing names
and shapes win; update this file to match) and adds stubs. After `base-v2`, only stream 5 edits it.

## Types (src/lib/types.ts) — additions
```ts
interface Session {
  code: string;              // join code, e.g. "DEMO42"
  title: string;
  exerciseIds: string[];     // ordered
  createdAt: string;
}

interface StudentSummary {   // what the dashboard grid renders
  studentId: string; name: string; sessionCode: string;
  attempts: number; correct: number; hintsUsed: number;
  currentExerciseId?: string;
  lastMisconception?: string;
  needs?: "support" | "challenge" | "on_track"; // from latest diagnosis
  lastActiveAt: string;
}

interface SessionInsights {  // cached AI output for a session
  sessionCode: string;
  patterns: ClassPattern[];
  options: TeacherOption[];   // each option gets a stable `id`
  diagnoses: StudentDiagnosis[];
  basedOnAttemptCount: number;
  updatedAt: string;
}

interface OptionDecision {
  sessionCode: string; optionId: string;
  decision: "accepted" | "edited" | "dismissed";
  editedText?: string;
  decidedAt: string;
}

interface DashboardPayload {
  session: Session;
  students: StudentSummary[];
  recentAttempts: Attempt[];      // newest first, max 50
  insights: SessionInsights | null;
  decisions: OptionDecision[];
}
```
`TeacherOption` gains `id: string` (additive).

## Library functions
### src/lib/db.ts — owner: stream 4
```ts
createSession(input: { title: string; exerciseIds: string[] }): Promise<Session>
getSession(code: string): Promise<Session | null>
addExerciseToSession(code: string, exercise: Exercise): Promise<Exercise>  // saves exercise + appends id
getExercise(id: string): Promise<Exercise | null>
getSessionExercises(code: string): Promise<Exercise[]>
// existing attempt/student functions stay as they are
saveInsights(insights: SessionInsights): Promise<void>
getInsights(code: string): Promise<SessionInsights | null>
saveOptionDecision(d: OptionDecision): Promise<void>
getOptionDecisions(code: string): Promise<OptionDecision[]>
getAttemptCount(code: string): Promise<number>
```
### src/lib/grading.ts — owner: stream 1
```ts
gradeAttempt(exercise: Exercise, answer: unknown): { correct: boolean; detail?: string }
// handles parsons, find_bug, predict_output
```
### src/lib/ai/insights.ts — owner: stream 3
```ts
classifyAttempt(attempt: Attempt, exercise: Exercise): Promise<{ misconception?: string; evidence?: string }>
refreshInsights(sessionCode: string, opts?: { force?: boolean }): Promise<SessionInsights>
// throttled: no-op returning cached insights unless attempt count changed AND >=30s since last run
generateExercises(input: GenerateInput): Promise<Exercise[]>   // drafts; teacher must approve
interface GenerateInput { concept: string; kind: ExerciseKind; baseExerciseId?: string; count: 1 | 2 | 3; language: "python" }
```

## API routes
| Route | Owner | Request | Response |
|---|---|---|---|
| `POST /api/attempts` | 4 | `{exerciseId, studentId, sessionCode, answer, studentName?}` | `201 Attempt` — grades with `gradeAttempt`, saves, awaits `classifyAttempt`, schedules `refreshInsights` via `after()` |
| `GET /api/dashboard?session=CODE` | 4 | — | `DashboardPayload`. **Never calls OpenAI**; reads cache only |
| `POST /api/sessions` | 4 | `{title, exerciseIds}` | `201 Session` |
| `GET /api/sessions/[code]` | 4 | — | `{session, exercises}` |
| `POST /api/sessions/[code]/exercises` | 4 | `{exercise}` | `201 Exercise` (teacher-approved draft) |
| `POST /api/options/decision` | 4 | `{sessionCode, optionId, decision, editedText?}` | `200 {ok:true}` |
| `POST /api/hint` | 3 | `{exerciseId, studentId, sessionCode, answer, language?}` | `Hint` (existing) |
| `POST /api/insights/refresh` | 3 | `{sessionCode, force?}` | `SessionInsights` |
| `POST /api/generate` | 3 | `GenerateInput` | `{exercises: Exercise[]}` |
| `POST /api/diagnose`, `/api/patterns` | 3 | existing | existing (thin wrappers over insights.ts) |

Errors: 400 with zod details, 404 unknown ids, 500 generic message (details logged server-side).

## Tables (Supabase) — owner: stream 4
Existing tables stay. Add: `insights (session_code pk, data jsonb, based_on_attempt_count int, updated_at)`,
`option_decisions (id, session_code, option_id, decision, edited_text, decided_at)`,
plus `sessions.exercise_ids` / session-exercise link if missing. Generated exercises go in `exercises`.
