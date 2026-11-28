import type { ClassPattern, TeacherOption } from "@/lib/types";
import { MOCK_SESSION_CODE } from "./attempts";

// Consistent with mockAttempts (att-01 … att-15).
export const mockPatterns: ClassPattern[] = [
  {
    sessionCode: MOCK_SESSION_CODE,
    misconception: "copy_vs_reference",
    concept: "references",
    studentIds: ["stu-laia", "stu-nora"],
    exampleAttemptIds: ["att-08", "att-15"],
  },
  {
    sessionCode: MOCK_SESSION_CODE,
    misconception: "off_by_one",
    concept: "indexing",
    studentIds: ["stu-pau", "stu-nora"],
    exampleAttemptIds: ["att-12", "att-13"],
  },
  {
    sessionCode: MOCK_SESSION_CODE,
    misconception: "return_inside_loop",
    concept: "loops",
    studentIds: ["stu-marc"],
    exampleAttemptIds: ["att-04"],
  },
];

export const mockTeacherOptions: TeacherOption[] = [
  {
    id: "opt-reframe-aliasing",
    title: "Reframe variables as labels on boxes",
    rationale: "2 of 5 students predicted that `b = a` makes a copy. Drawing a and b as two arrows to one list targets this directly.",
    kind: "reframe",
    targetStudentIds: ["stu-laia", "stu-nora"],
  },
  {
    id: "opt-warmup-range",
    title: "Warm-up: predict list(range(1, 4))",
    rationale: "Off-by-one on range() bounds showed up in the find_max exercise for 2 students.",
    kind: "warmup_exercise",
    targetStudentIds: ["stu-pau", "stu-nora"],
  },
  {
    id: "opt-pair-ana-pau",
    title: "Pair Ana with Pau",
    rationale: "Ana solved every exercise without hints; Pau is stuck on loop structure.",
    kind: "pairing",
    targetStudentIds: ["stu-ana", "stu-pau"],
  },
  {
    id: "opt-checkin-pau",
    title: "Check in with Pau",
    rationale: "Used all 3 hint levels on the Parsons exercise and is still incorrect.",
    kind: "check_in",
    targetStudentIds: ["stu-pau"],
  },
];
