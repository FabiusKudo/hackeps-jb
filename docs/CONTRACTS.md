# Contracts (frozen at `base-v2`)

Reconciled by stream 0 with the code on `main`: existing names and shapes won. After `base-v2`, only
stream 5 edits this file. Anything marked `STUB(owner: stream N)` in code compiles and returns
contract-shaped data but must be replaced by stream N **with the same signature**.

> Changes vs. the planning draft (read this if your stream file says otherwise; **this file wins**):
> - Decisions route is **`POST /api/options`** (existing), not `/api/options/decision`. Body uses `action`.
> - Dashboard returns `DashboardSnapshot` (alias `DashboardPayload`). Student cards are in `diagnoses`
>   (type `StudentSummary` with `status`/`reason`/`currentMisconception`/`updatedAt`), options are
>   `DashboardOption` (with teacher decision merged in), not raw `TeacherOption`.
> - `getExercise` returns `Exercise | undefined` (not `null`).
> - Persisted decision type is `OptionDecisionRecord` (name `OptionDecision` was already taken by the
>   request body type in `db.ts`). `saveOptionDecision` is not a separate function: `decideOption` persists.
> - Grading: `src/lib/grade.ts` moved to `src/lib/grading.ts`; `isCorrect` kept, `gradeAttempt` added.

## Types (src/lib/types.ts)
Existing: `Exercise`, `Attempt`, `Hint`, `StudentDiagnosis`, `ClassPattern`, `Student`, `StudentStatus`,
`PatternSummary`, `DashboardOption`, `DashboardOptionKind`, `TeacherOptionStatus`. Changed/added:

```ts
interface TeacherOption {      // AI suggestion — teacher decides
  id: string;                  // NEW: stable across refreshes (same kind + targets → same id)
  title: string; rationale: string;
  kind: "reframe" | "warmup_exercise" | "pairing" | "check_in";
  targetStudentIds?: string[];
}

interface Session {
  code: string;                // join code, upper case, e.g. "DEMO42"
  title?: string;
  exerciseIds: string[];       // NEW: ordered
  createdAt: string;
}

interface StudentSummary {     // one dashboard card (existing shape)
  studentId: string; name: string; sessionCode: string;
  status: "support" | "challenge" | "on_track";   // = latest diagnosis `needs`, else heuristic
  reason: string;              // one short sentence for the teacher
  attempts: number; correct: number; hintsUsed: number;
  currentMisconception?: string;
  currentExerciseId?: string;  // NEW: exercise of the latest attempt
  updatedAt: string;           // last activity
}

interface SessionInsights {    // NEW: cached AI output for a session
  sessionCode: string;
  patterns: ClassPattern[];
  options: TeacherOption[];
  diagnoses: StudentDiagnosis[];
  basedOnAttemptCount: number;
  updatedAt: string;
}

interface OptionDecisionRecord {  // NEW: a row of option_decisions
  sessionCode: string; optionId: string;
  status: "accepted" | "dismissed";
  title: string; body: string;    // final text (teacher may have edited)
  editedByTeacher: boolean;
  decidedAt: string;
}

interface DashboardSnapshot {  // GET /api/dashboard   (type DashboardPayload = DashboardSnapshot)
  sessionCode: string;
  diagnoses: StudentSummary[];
  patterns: PatternSummary[];  // deterministic grouping of tagged attempts
  options: DashboardOption[];  // from insights.options if cached, else mocks; decisions merged
  generatedAt: string;
  session: Session | null;     // NEW
  recentAttempts: Attempt[];   // NEW: newest first, max 50
  insights: SessionInsights | null; // NEW: raw cache (patterns, TeacherOptions with ids, diagnoses)
}
```
`TeacherOption` → `DashboardOption` mapping (`toDashboardOption` in db.ts): reframe→reexplain,
warmup_exercise→assign_exercise, pairing/check_in→small_group, `rationale`→`body`, status "proposed".

Answer shapes (`Attempt.answer`): parsons `number[]` (indices into `lines`, in placed order) ·
find_bug `{ line: number, reason?: string }` (0-based) · predict_output `{ output: string }`.
A post-correct explanation may add `explanation: string` to the object.

## Library functions
### src/lib/db.ts — owner: stream 4 (server-only; mock fallback when Supabase env vars missing)
```ts
// Existing (unchanged)
getStudents(code): Promise<{id, name}[]>
joinSession(code, name): Promise<{id, name} | undefined>
getExercises(): Promise<Exercise[]>
getExercise(id): Promise<Exercise | undefined>
getAttempts(code): Promise<Attempt[]>                       // oldest first
getStudentAttempts(code, studentId): Promise<Attempt[]>     // oldest first
submitAttempt(attempt: Omit<Attempt,"id"|"createdAt">, studentName?): Promise<Attempt>
setAttemptMisconception(attemptId, misconception): Promise<void>
getHintEvents / getHintsUsed / recordHint                   // hint history
getLatestDiagnosis(code, studentId) / saveDiagnosis(d)
getStudentSummaries(code) / getPatternSummaries(code)
getDashboardOptions(code): Promise<DashboardOption[]>
decideOption(code, optionId, decision: OptionDecision): Promise<DashboardOption | undefined>
  // OptionDecision = {action:"accept", title?, body?} | {action:"dismiss"} | {action:"reset"}
getDashboard(code): Promise<DashboardSnapshot>
// New
createSession(input: { title: string; exerciseIds: string[] }): Promise<Session>
getSession(code): Promise<Session | null>
addExerciseToSession(code, exercise: Exercise): Promise<Exercise>   // saves + appends id
getSessionExercises(code): Promise<Exercise[]>                       // session order
saveInsights(insights: SessionInsights): Promise<void>               // Supabase `insights`; memory fallback
getInsights(code): Promise<SessionInsights | null>                   // mock mode: DEMO42 starts with mockSessionInsights
getOptionDecisions(code): Promise<OptionDecisionRecord[]>           // mock mode: in-memory decisions
getAttemptCount(code): Promise<number>
toDashboardOption(code, o: TeacherOption): DashboardOption
```
### src/lib/grading.ts — owner: stream 1
```ts
gradeAttempt(exercise: Exercise, answer: unknown): { correct: boolean; detail?: string }
isCorrect(exercise, answer): boolean   // existing; used by /api/hint
```
### src/lib/ai/insights.ts — owner: stream 3
```ts
classifyAttempt(attempt: Attempt, exercise: Exercise): Promise<{ misconception?: string; evidence?: string }>
refreshInsights(sessionCode: string, opts?: { force?: boolean }): Promise<SessionInsights>
// throttled: returns cache unless attempt count changed AND >=30s since last run (or force)
generateExercises(input: GenerateInput): Promise<Exercise[]>   // drafts; teacher must approve
interface GenerateInput { concept: string; kind: ExerciseKind; baseExerciseId?: string; count: 1 | 2 | 3; language: "python" }
```
Existing AI modules stay: `ai/hints.ts` (`generateHint`, `generateExplainQuestion`), `ai/hintGuard.ts`,
`ai/diagnose.ts` (`diagnoseStudent`), `ai/patterns.ts` (`findClassPatterns`, `optionId`).

## API routes
| Route | Owner | Request | Response |
|---|---|---|---|
| `POST /api/join` | 4 | `{sessionCode, name}` | `200 {id, name}` · 404 unknown session |
| `POST /api/attempts` | 4 | `{exerciseId, studentId, sessionCode, answer, studentName?}` | `201 Attempt` — grades with `gradeAttempt`, saves, awaits `classifyAttempt` (wrong only), `after(refreshInsights)` |
| `GET /api/dashboard?session=CODE` | 4 | — | `DashboardSnapshot`. **Never calls OpenAI**; reads cache only |
| `POST /api/sessions` | 4 | `{title, exerciseIds}` | `201 Session` |
| `GET /api/sessions/[code]` | 4 | — | `{session, exercises}` · 404 |
| `POST /api/sessions/[code]/exercises` | 4 | `{exercise}` | `201 Exercise` (teacher-approved draft) · 404 |
| `POST /api/options` | 4 | `{sessionCode, optionId, decision: {action:"accept",title?,body?}\|{action:"dismiss"}\|{action:"reset"}}` | `200 DashboardOption` · 404 |
| `POST /api/hint` | 3 | `{exerciseId, studentId, sessionCode, answer, language?}` | `Hint` (+ `x-hint-*` headers) |
| `POST /api/insights/refresh` | 3 | `{sessionCode, force?}` | `SessionInsights` |
| `POST /api/generate` | 3 | `GenerateInput` | `{exercises: Exercise[]}` |
| `POST /api/diagnose` | 3 | `{studentId, sessionCode}` | `StudentDiagnosis` |
| `POST /api/patterns` | 3 | `{sessionCode}` | `{patterns: ClassPattern[], options: TeacherOption[]}` |
| `POST /api/classify` | 3 | `{exerciseId, answer}` | `{correct, misconception?, evidence?}` — prefer `classifyAttempt` in code |

Errors: 400 `{error, details}` (zod), 404 unknown ids, 500 generic message (details logged server-side).

## Tables (Supabase) — owner: stream 4
Existing: `exercises`, `attempts`, `sessions (code, title, created_at)`, `students`, `hints`, `diagnoses`,
`option_decisions (session_code, option_id, status, title, body, edited_by_teacher, decided_at; pk session_code+option_id)`.
To add: `insights (session_code pk, data jsonb, based_on_attempt_count int, updated_at)`,
`sessions.exercise_ids text[]` (until then `getSession` returns every library exercise). Generated
exercises go in `exercises`.

## Fixtures (src/mocks)
DEMO42: `mockSession` (3 exercises, one per kind), `mockStudents` (5), `mockAttempts` (15, with
misconceptions), `mockDiagnoses`, `mockPatterns`, `mockTeacherOptions` (with ids),
`mockSessionInsights` (2 patterns, 3 options), `mockDashboardOptions`.
