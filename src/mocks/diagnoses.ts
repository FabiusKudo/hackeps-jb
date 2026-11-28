import type { StudentDiagnosis } from "@/lib/types";
import { MOCK_SESSION_CODE } from "./attempts";

// Consistent with mockAttempts (att-01 … att-15).
const updatedAt = new Date(Date.UTC(2026, 10, 28, 10, 14)).toISOString();

export const mockDiagnoses: StudentDiagnosis[] = [
  {
    studentId: "stu-ana",
    sessionCode: MOCK_SESSION_CODE,
    hypothesis: "Solid on loops, indexing and references; ready for harder variants.",
    evidence: ["att-01", "att-02", "att-03"],
    confidence: "high",
    needs: "challenge",
    updatedAt,
  },
  {
    studentId: "stu-marc",
    sessionCode: MOCK_SESSION_CODE,
    hypothesis: "Points at the line where the error appears rather than the line that causes it.",
    evidence: ["att-04", "att-06", "chose line 3 (numbers[i]) instead of the range() line"],
    confidence: "medium",
    needs: "support",
    updatedAt,
  },
  {
    studentId: "stu-laia",
    sessionCode: MOCK_SESSION_CODE,
    hypothesis: "Thinks `b = a` copies the list, so changes to b don't affect a.",
    evidence: ["att-08", "att-09", "predicted len(a) == 3 twice"],
    confidence: "high",
    needs: "support",
    updatedAt,
  },
  {
    studentId: "stu-pau",
    sessionCode: MOCK_SESSION_CODE,
    hypothesis: "Unsure which lines belong inside the loop body; also misreads range() bounds.",
    evidence: ["att-10", "att-11", "att-12", "3 hints used on the Parsons exercise"],
    confidence: "medium",
    needs: "support",
    updatedAt,
  },
  {
    studentId: "stu-nora",
    sessionCode: MOCK_SESSION_CODE,
    hypothesis: "Fixed the off-by-one after a hint, but treats assignment of lists as copying.",
    evidence: ["att-13", "att-14", "att-15"],
    confidence: "low",
    needs: "on_track",
    updatedAt,
  },
];
