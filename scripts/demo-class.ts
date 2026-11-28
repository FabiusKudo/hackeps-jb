// Demo class for session DEMO42, built on src/mocks (which stay untouched as the UI fixture).
// Story for the stage: off_by_one on find_max is the clear class-wide pattern (4 students),
// copy_vs_reference is second (3), and Pau + Jordi are stuck on the same misconception.
import type { Attempt, StudentDiagnosis } from "@/lib/types";
import { MOCK_SESSION_CODE, mockAttempts, mockDiagnoses, mockStudents } from "@/mocks";

export const DEMO_SESSION = { code: MOCK_SESSION_CODE, title: "Python 1 · Loops & lists" };

export const demoStudents = [
  ...mockStudents,
  { id: "stu-jordi", name: "Jordi" },
  { id: "stu-martina", name: "Martina" },
];

const P = "ex-parsons-sum-evens";
const F = "ex-findbug-find-max"; // bug is line 2: range(1, len(numbers) + 1)
const O = "ex-predict-list-alias";

const at = (minute: number) => new Date(Date.UTC(2026, 10, 28, 10, minute)).toISOString();

type Extra = Omit<Attempt, "id" | "sessionCode">;

const extras: Extra[] = [
  // Jordi — fine on loops, stuck on the range() bound
  { exerciseId: P, studentId: "stu-jordi", answer: [0, 1, 2, 3, 4, 5], correct: true, hintsUsed: 0, createdAt: at(3) },
  { exerciseId: F, studentId: "stu-jordi", answer: { line: 4 }, correct: false, hintsUsed: 1, misconception: "off_by_one", createdAt: at(7) },
  { exerciseId: F, studentId: "stu-jordi", answer: { line: 1 }, correct: false, hintsUsed: 2, misconception: "off_by_one", createdAt: at(11) },
  { exerciseId: F, studentId: "stu-jordi", answer: { line: 4 }, correct: false, hintsUsed: 3, misconception: "off_by_one", createdAt: at(14) },

  // Martina — slips on the bound, recovers after a hint, then trips on list aliasing
  { exerciseId: P, studentId: "stu-martina", answer: [0, 1, 2, 3, 4, 5], correct: true, hintsUsed: 0, createdAt: at(2) },
  { exerciseId: F, studentId: "stu-martina", answer: { line: 1 }, correct: false, hintsUsed: 0, misconception: "off_by_one", createdAt: at(6) },
  { exerciseId: F, studentId: "stu-martina", answer: { line: 2 }, correct: true, hintsUsed: 1, createdAt: at(10) },
  { exerciseId: O, studentId: "stu-martina", answer: { output: "3\nTrue" }, correct: false, hintsUsed: 0, misconception: "copy_vs_reference", createdAt: at(13) },
];

export const demoAttempts: Attempt[] = [
  ...mockAttempts,
  ...extras.map((e, i) => ({
    ...e,
    id: `att-${String(mockAttempts.length + i + 1).padStart(2, "0")}`, // att-16 … att-23
    sessionCode: MOCK_SESSION_CODE,
  })),
];

// Written after the last attempt (10:14), so the dashboard treats them as fresh.
const diagnosedAt = at(15);

export const demoDiagnoses: StudentDiagnosis[] = [
  ...mockDiagnoses,
  {
    studentId: "stu-jordi",
    sessionCode: MOCK_SESSION_CODE,
    hypothesis: "Reads range(1, len(numbers) + 1) as stopping at the last element; doesn't connect the last index to len - 1.",
    evidence: ["att-17", "att-18", "att-19", "3 wrong lines on find_max, all around the loop bound"],
    confidence: "high",
    needs: "support",
    updatedAt: diagnosedAt,
  },
  {
    studentId: "stu-martina",
    sessionCode: MOCK_SESSION_CODE,
    hypothesis: "Fixed the loop bound after one hint; now treats b = a as a copy of the list.",
    evidence: ["att-21", "att-22", "att-23"],
    confidence: "medium",
    needs: "on_track",
    updatedAt: diagnosedAt,
  },
];
