import type { StudentSummary, DashboardOption } from "@/lib/types";
import { MOCK_SESSION_CODE } from "./attempts";

const S = MOCK_SESSION_CODE;
const updated = new Date(Date.UTC(2026, 10, 28, 10, 13)).toISOString();

// What the diagnosis step (AI + heuristics) would produce from mockAttempts.
export const mockStudentSummaries: StudentSummary[] = [
  {
    studentId: "stu-ana", name: "Ana", sessionCode: S, status: "challenge",
    reason: "3/3 correct with 1 hint total. Ready for something harder.",
    attempts: 3, correct: 3, hintsUsed: 1, updatedAt: updated,
  },
  {
    studentId: "stu-marc", name: "Marc", sessionCode: S, status: "on_track",
    reason: "Fixed the loop ordering after hints; now on find-the-bug.",
    attempts: 3, correct: 1, hintsUsed: 4, currentMisconception: "symptom_not_cause", updatedAt: updated,
  },
  {
    studentId: "stu-laia", name: "Laia", sessionCode: S, status: "support",
    reason: "Two wrong predictions in a row on list aliasing, even with hints.",
    attempts: 3, correct: 1, hintsUsed: 2, currentMisconception: "copy_vs_reference", updatedAt: updated,
  },
  {
    studentId: "stu-pau", name: "Pau", sessionCode: S, status: "support",
    reason: "No correct answers yet; used 6 hints on 3 tries.",
    attempts: 3, correct: 0, hintsUsed: 6, currentMisconception: "off_by_one", updatedAt: updated,
  },
  {
    studentId: "stu-nora", name: "Nora", sessionCode: S, status: "on_track",
    reason: "Got past the off-by-one; working on the aliasing exercise now.",
    attempts: 3, correct: 1, hintsUsed: 4, currentMisconception: "copy_vs_reference", updatedAt: updated,
  },
];

// What the AI would suggest. These always start as "proposed": the teacher decides.
export const mockDashboardOptions: DashboardOption[] = [
  {
    id: "opt-alias-reexplain", sessionCode: S, kind: "reexplain",
    title: "Re-explain: variables are labels, not boxes",
    body:
      "Draw `a = [1, 2, 3]` as one list with an arrow from `a`. Then ask the class: after `b = a`, how many lists exist? Let them vote before you draw the second arrow.",
    misconception: "copy_vs_reference", targetStudentIds: ["stu-laia", "stu-nora"],
    status: "proposed", editedByTeacher: false,
  },
  {
    id: "opt-range-group", sessionCode: S, kind: "small_group",
    title: "5-minute huddle on range() boundaries",
    body:
      "Sit with Pau and Nora. Ask them to write down, without running it, every value `i` takes in `range(1, 4)`. Then compare with `len([10, 20, 30])`.",
    misconception: "off_by_one", targetStudentIds: ["stu-pau", "stu-nora"],
    status: "proposed", editedByTeacher: false,
  },
  {
    id: "opt-pau-parsons", sessionCode: S, kind: "assign_exercise",
    title: "Give Pau a shorter Parsons warm-up",
    body:
      "Pau is mixing up what belongs inside the loop. A 4-line Parsons problem (counter + one loop, no if) would rebuild confidence before going back to sum_evens.",
    misconception: "init_inside_loop", targetStudentIds: ["stu-pau"],
    status: "proposed", editedByTeacher: false,
  },
  {
    id: "opt-ana-extension", sessionCode: S, kind: "extension",
    title: "Challenge for Ana: predict a list.copy() variant",
    body:
      "Same code as the aliasing exercise, but with `b = a.copy()`. Ask Ana to predict both lines of output and explain the difference to a classmate.",
    targetStudentIds: ["stu-ana"],
    status: "proposed", editedByTeacher: false,
  },
];
