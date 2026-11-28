import type { Session, SessionInsights } from "@/lib/types";
import { MOCK_SESSION_CODE } from "./attempts";
import { mockDiagnoses } from "./diagnoses";
import { mockExercises } from "./exercises";
import { mockPatterns, mockTeacherOptions } from "./patterns";

export const mockSession: Session = {
  code: MOCK_SESSION_CODE,
  title: "Python 1 · Loops & lists",
  exerciseIds: mockExercises.map((e) => e.id), // parsons → find_bug → predict_output
  createdAt: new Date(Date.UTC(2026, 10, 28, 10, 0)).toISOString(),
};

// What refreshInsights() would cache for DEMO42: 2 patterns, 3 options (reframe, warm-up, pairing).
export const mockSessionInsights: SessionInsights = {
  sessionCode: MOCK_SESSION_CODE,
  patterns: mockPatterns.slice(0, 2),
  options: mockTeacherOptions.slice(0, 3),
  diagnoses: mockDiagnoses,
  basedOnAttemptCount: 15,
  updatedAt: new Date(Date.UTC(2026, 10, 28, 10, 14)).toISOString(),
};
