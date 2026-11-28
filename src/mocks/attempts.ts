import type { Attempt } from "@/lib/types";

export const MOCK_SESSION_CODE = "DEMO42";

export const mockStudents = [
  { id: "stu-ana", name: "Ana" },
  { id: "stu-marc", name: "Marc" },
  { id: "stu-laia", name: "Laia" },
  { id: "stu-pau", name: "Pau" },
  { id: "stu-nora", name: "Nora" },
];

// Answer shapes (mock convention until components define them):
//   parsons:        number[]  — indices into exercise.lines, in the order the student placed them
//   find_bug:       { line: number }  — 0-based
//   predict_output: { output: string }
const P = "ex-parsons-sum-evens";
const F = "ex-findbug-find-max";
const O = "ex-predict-list-alias";

function at(minute: number) {
  return new Date(Date.UTC(2026, 10, 28, 10, minute)).toISOString();
}

type Seed = Omit<Attempt, "id" | "sessionCode">;

const seeds: Seed[] = [
  // Ana — solid
  { exerciseId: P, studentId: "stu-ana", answer: [0, 1, 2, 3, 4, 5], correct: true, hintsUsed: 0, createdAt: at(2) },
  { exerciseId: F, studentId: "stu-ana", answer: { line: 2 }, correct: true, hintsUsed: 0, createdAt: at(6) },
  { exerciseId: O, studentId: "stu-ana", answer: { output: "4\nTrue" }, correct: true, hintsUsed: 1, createdAt: at(9) },

  // Marc — return inside the loop, picks the crashing line
  { exerciseId: P, studentId: "stu-marc", answer: [0, 1, 2, 3, 5, 4], correct: false, hintsUsed: 1, misconception: "return_inside_loop", createdAt: at(3) },
  { exerciseId: P, studentId: "stu-marc", answer: [0, 1, 2, 3, 4, 5], correct: true, hintsUsed: 2, createdAt: at(5) },
  { exerciseId: F, studentId: "stu-marc", answer: { line: 3 }, correct: false, hintsUsed: 1, misconception: "symptom_not_cause", createdAt: at(8) },

  // Laia — copy vs reference
  { exerciseId: P, studentId: "stu-laia", answer: [0, 1, 2, 3, 4, 5], correct: true, hintsUsed: 0, createdAt: at(2) },
  { exerciseId: O, studentId: "stu-laia", answer: { output: "3\nFalse" }, correct: false, hintsUsed: 0, misconception: "copy_vs_reference", createdAt: at(7) },
  { exerciseId: O, studentId: "stu-laia", answer: { output: "3\nTrue" }, correct: false, hintsUsed: 2, misconception: "copy_vs_reference", createdAt: at(10) },

  // Pau — stuck: indentation + off-by-one
  { exerciseId: P, studentId: "stu-pau", answer: [0, 2, 1, 3, 4, 5], correct: false, hintsUsed: 1, misconception: "init_inside_loop", createdAt: at(4) },
  { exerciseId: P, studentId: "stu-pau", answer: [0, 1, 2, 4, 3, 5], correct: false, hintsUsed: 3, misconception: "condition_order", createdAt: at(8) },
  { exerciseId: F, studentId: "stu-pau", answer: { line: 1 }, correct: false, hintsUsed: 2, misconception: "off_by_one", createdAt: at(12) },

  // Nora — off-by-one, then recovers
  { exerciseId: F, studentId: "stu-nora", answer: { line: 4 }, correct: false, hintsUsed: 1, misconception: "off_by_one", createdAt: at(5) },
  { exerciseId: F, studentId: "stu-nora", answer: { line: 2 }, correct: true, hintsUsed: 2, createdAt: at(9) },
  { exerciseId: O, studentId: "stu-nora", answer: { output: "3\nFalse" }, correct: false, hintsUsed: 1, misconception: "copy_vs_reference", createdAt: at(13) },
];

export const mockAttempts: Attempt[] = seeds.map((s, i) => ({
  ...s,
  id: `att-${String(i + 1).padStart(2, "0")}`,
  sessionCode: MOCK_SESSION_CODE,
}));
