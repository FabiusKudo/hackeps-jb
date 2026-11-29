// Demo class DEMO42 for the stage (pure data, no DB). Used by scripts/seed-demo.ts.
// 20 students, 4 exercises, timestamps in the last ~25 minutes so the dashboard looks live.
// Story: three class-wide misconceptions the teacher should see at a glance —
//   off_by_one        (find_max: range(1, len + 1))           7 students
//   assign_vs_compare (count_tens: `count == count + 1`)      5 students
//   copy_vs_reference (b = a; b.append(4))                    5 students
// plus 4 strong students (→ "challenge") and a few stuck ones with saved diagnoses (agent memory).
import { isCorrect } from "@/lib/grading";
import type { Attempt, ClassPattern, Exercise, SessionInsights, StudentDiagnosis, TeacherOption } from "@/lib/types";
import { mockExercises } from "@/mocks";

export const DEMO_CODE = "DEMO42";
export const DEMO_TITLE = "Python 1 · Loops & lists";

export const countTens: Exercise = {
  id: "ex-findbug-count-tens",
  kind: "find_bug",
  title: "Why does count_tens always return 0?",
  concept: "equality",
  language: "python",
  lines: [
    "def count_tens(scores):",
    "    count = 0",
    "    for s in scores:",
    "        if s == 10:",
    "            count == count + 1",
    "    return count",
  ],
  bugLine: 4,
};

const byId = (id: string) => {
  const e = mockExercises.find((x) => x.id === id);
  if (!e) throw new Error(`mock exercise ${id} missing`);
  return e;
};
const P = byId("ex-parsons-sum-evens");
const F = byId("ex-findbug-find-max"); // bug line 2
const O = byId("ex-predict-list-alias"); // "4\nTrue"
const C = countTens; // bug line 4

export const demoExercises: Exercise[] = [P, F, C, O];
export const demoExerciseIds = demoExercises.map((e) => e.id); // play order

// ── Answers ──
const A = {
  pOk: [0, 1, 2, 3, 4, 5],
  pInit: [0, 2, 1, 3, 4, 5], // total = 0 inside the loop
  pReturn: [0, 1, 2, 3, 5, 4], // return inside the loop
  fOk: { line: 2 },
  fSymptom: { line: 3 }, // numbers[i] — where it crashes
  fBody: { line: 4 },
  cOk: { line: 4 },
  cIf: { line: 3, reason: "it should be s = 10" }, // thinks the comparison is the bug
  cInit: { line: 1 },
  oOk: { output: "4\nTrue" },
  oCopy: { output: "3\nFalse" },
  oCopy2: { output: "3\nTrue" },
};

type Step = [Exercise, unknown, number /* hints */, string? /* misconception if wrong */];

const ok = (e: Exercise, answer: unknown, hints = 0): Step => [e, answer, hints];
const no = (e: Exercise, answer: unknown, tag: string, hints = 0): Step => [e, answer, hints, tag];

// Profiles: name → ordered attempts.
const strong = (): Step[] => [ok(P, A.pOk), ok(F, A.fOk), ok(C, A.cOk), ok(O, A.oOk)];

const roster: [id: string, name: string, steps: Step[]][] = [
  // Strong: everything right, no hints → "challenge"
  ["stu-ana", "Ana", strong()],
  ["stu-oriol", "Oriol", strong()],
  ["stu-clara", "Clara", strong()],
  ["stu-hugo", "Hugo", [ok(P, A.pOk), ok(F, A.fOk), ok(C, A.cOk, 1), ok(O, A.oOk)]],

  // off_by_one on find_max — stuck
  ["stu-marc", "Marc", [ok(P, A.pOk), no(F, A.fSymptom, "off_by_one"), no(F, A.fBody, "off_by_one", 1), no(F, A.fSymptom, "off_by_one", 2)]],
  ["stu-jordi", "Jordi", [ok(P, A.pOk), no(F, A.fBody, "off_by_one", 1), no(F, A.fSymptom, "off_by_one", 2), no(F, A.fBody, "off_by_one", 3)]],
  ["stu-pau", "Pau", [no(P, A.pInit, "init_inside_loop", 1), ok(P, A.pOk, 2), no(F, A.fSymptom, "off_by_one", 2), no(F, A.fSymptom, "off_by_one", 3)]],
  ["stu-irene", "Irene", [ok(P, A.pOk), no(F, A.fSymptom, "off_by_one"), no(F, A.fSymptom, "off_by_one", 1)]],
  // off_by_one — recovered after a hint
  ["stu-martina", "Martina", [ok(P, A.pOk), no(F, A.fSymptom, "off_by_one"), ok(F, A.fOk, 1), no(O, A.oCopy2, "copy_vs_reference")]],
  ["stu-biel", "Biel", [ok(P, A.pOk), no(F, A.fBody, "off_by_one"), ok(F, A.fOk, 1), ok(C, A.cOk)]],

  // assign_vs_compare on count_tens — stuck
  ["stu-nil", "Nil", [ok(P, A.pOk), ok(F, A.fOk), no(C, A.cIf, "assign_vs_compare"), no(C, A.cIf, "assign_vs_compare", 1), no(C, A.cInit, "assign_vs_compare", 2)]],
  ["stu-carla", "Carla", [ok(P, A.pOk), ok(F, A.fOk, 1), no(C, A.cIf, "assign_vs_compare"), no(C, A.cIf, "assign_vs_compare", 2)]],
  ["stu-alex", "Àlex", [ok(P, A.pOk), ok(F, A.fOk), no(C, A.cIf, "assign_vs_compare", 1), no(C, A.cIf, "assign_vs_compare", 2)]],
  ["stu-sara", "Sara", [ok(P, A.pOk), ok(F, A.fOk), no(C, A.cIf, "assign_vs_compare"), ok(C, A.cOk, 1)]],
  ["stu-joan", "Joan", [no(P, A.pReturn, "return_inside_loop"), ok(P, A.pOk, 1), ok(F, A.fOk), no(C, A.cIf, "assign_vs_compare")]],

  // copy_vs_reference on the list alias
  ["stu-laia", "Laia", [ok(P, A.pOk), ok(F, A.fOk), ok(C, A.cOk), no(O, A.oCopy, "copy_vs_reference"), no(O, A.oCopy2, "copy_vs_reference", 1)]],
  ["stu-nora", "Nora", [ok(P, A.pOk), no(F, A.fSymptom, "off_by_one"), ok(F, A.fOk, 1), ok(C, A.cOk), no(O, A.oCopy, "copy_vs_reference")]],
  ["stu-pol", "Pol", [ok(P, A.pOk), ok(F, A.fOk), ok(C, A.cOk), no(O, A.oCopy2, "copy_vs_reference"), no(O, A.oCopy, "copy_vs_reference", 2)]],
  ["stu-emma", "Emma", [ok(P, A.pOk), ok(F, A.fOk), ok(C, A.cOk), no(O, A.oCopy, "copy_vs_reference", 1)]],

  // Just joined, nothing submitted yet
  ["stu-lucia", "Lucía", []],
];

// Ids are global primary keys: a rehearsal copy under another code (pnpm seed:demo --code X) gets prefixed ids.
const sid = (code: string, id: string) => (code === DEMO_CODE ? id : `${code.toLowerCase()}-${id}`);

export const demoStudents = (code = DEMO_CODE) => roster.map(([id, name]) => ({ id: sid(code, id), name }));

// ── Attempts: spread over the last ~25 minutes, students interleaved like a real class ──
export function buildDemoAttempts(code = DEMO_CODE, now = Date.now()): Attempt[] {
  const start = now - 25 * 60_000;
  const out: Attempt[] = [];
  roster.forEach(([studentId, , steps], s) => {
    steps.forEach(([exercise, answer, hints, tag], i) => {
      const correct = isCorrect(exercise, answer);
      if (correct === Boolean(tag)) {
        throw new Error(`demo data: ${studentId} step ${i} tagged=${Boolean(tag)} but correct=${correct}`);
      }
      const minute = 2 + i * 5 + (s % 5) * 0.7; // each student ~every 5 min, offset per student
      out.push({
        id: sid(code, `demo-att-${String(s + 1).padStart(2, "0")}-${i + 1}`),
        exerciseId: exercise.id,
        studentId: sid(code, studentId),
        sessionCode: code,
        answer,
        correct,
        hintsUsed: hints,
        ...(tag ? { misconception: tag } : {}),
        createdAt: new Date(start + minute * 60_000).toISOString(),
      });
    });
  });
  return out.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

// ── Saved diagnoses (what the diagnosis agent "remembers") for the stuck / interesting students ──
const DIAGNOSES: [studentId: string, hypothesis: string, needs: StudentDiagnosis["needs"], confidence: StudentDiagnosis["confidence"]][] = [
  ["stu-marc", "Points at numbers[i], where the crash shows up, not at range(), which causes it.", "support", "high"],
  ["stu-jordi", "Reads range(1, len(numbers) + 1) as stopping at the last element; doesn't link the last index to len - 1.", "support", "high"],
  ["stu-pau", "Shaky on loop structure and range() bounds; needs hints for every step.", "support", "medium"],
  ["stu-nil", "Believes `==` assigns and `=` compares: wants to change the if, not the update line.", "support", "high"],
  ["stu-carla", "Treats `count == count + 1` as an update; hasn't noticed it's a comparison whose result is thrown away.", "support", "medium"],
  ["stu-laia", "Thinks `b = a` copies the list, so changes to b don't affect a.", "support", "high"],
  ["stu-pol", "Expects a and b to be independent lists after `b = a`.", "support", "medium"],
  ["stu-ana", "Solid on loops, indexing, equality and references; ready for harder variants.", "challenge", "high"],
  ["stu-oriol", "Fast and accurate on all four exercises with no hints.", "challenge", "high"],
];

export function buildDemoDiagnoses(attempts: Attempt[], code = DEMO_CODE): StudentDiagnosis[] {
  return DIAGNOSES.map(([rawId, hypothesis, needs, confidence]) => {
    const studentId = sid(code, rawId);
    const mine = attempts.filter((a) => a.studentId === studentId);
    const last = mine.at(-1)?.createdAt ?? new Date().toISOString();
    return {
      studentId,
      sessionCode: code,
      hypothesis,
      evidence: mine.filter((a) => !a.correct).map((a) => a.id).slice(-3),
      confidence,
      needs,
      updatedAt: new Date(Date.parse(last) + 30_000).toISOString(), // after the last attempt → "fresh"
    };
  });
}

// ── Cached insights, so the dashboard has patterns + options before the first live refresh ──
// Option ids follow stream 3's optionId(): reframe/warm-up → kind + misconception, pairing → sorted ids.
export function buildDemoInsights(
  attempts: Attempt[],
  diagnoses: StudentDiagnosis[],
  code = DEMO_CODE,
  now = Date.now(),
): SessionInsights {
  const concept = (exerciseId: string) => demoExercises.find((e) => e.id === exerciseId)?.concept ?? "unknown";
  const tags = new Map<string, Attempt[]>();
  for (const a of attempts) if (a.misconception) tags.set(a.misconception, [...(tags.get(a.misconception) ?? []), a]);
  const patterns: ClassPattern[] = [...tags.entries()]
    .map(([misconception, list]) => ({
      sessionCode: code,
      misconception,
      concept: concept(list[0].exerciseId),
      studentIds: [...new Set(list.map((a) => a.studentId))],
      exampleAttemptIds: list.slice(-3).map((a) => a.id),
    }))
    .filter((p) => p.studentIds.length >= 2)
    .sort((x, y) => y.studentIds.length - x.studentIds.length);

  const who = (tag: string) => patterns.find((p) => p.misconception === tag)?.studentIds ?? [];
  const pair = [sid(code, "stu-ana"), sid(code, "stu-jordi")].sort();
  const options: TeacherOption[] = [
    {
      id: "opt-reframe-off-by-one",
      kind: "reframe",
      title: "Re-explain range() bounds with a 3-item list on the board",
      rationale: `${who("off_by_one").length} students point at numbers[i] instead of range(1, len + 1). Tracing i = 1, 2, 3 on a 3-item list shows where the last valid index is.`,
      targetStudentIds: who("off_by_one"),
    },
    {
      id: "opt-warmup_exercise-assign-vs-compare",
      kind: "warmup_exercise",
      title: "2-minute warm-up: = or == ?",
      rationale: `${who("assign_vs_compare").length} students want to change the if on count_tens. Five one-line \"assign or compare?\" cards before the next exercise.`,
      targetStudentIds: who("assign_vs_compare"),
    },
    {
      id: `opt-pairing-${pair.join("-")}`,
      kind: "pairing",
      title: "Pair Ana with Jordi on find_max",
      rationale: "Ana solved everything without hints; Jordi has 3 wrong lines on find_max. Ana explains her trace, Jordi drives.",
      targetStudentIds: pair,
    },
  ];

  return {
    sessionCode: code,
    patterns,
    options,
    diagnoses,
    basedOnAttemptCount: attempts.length,
    updatedAt: new Date(now).toISOString(),
  };
}
