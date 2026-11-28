import { mockPatterns, mockTeacherOptions } from "@/mocks";

// Stub: returns mock class patterns + teacher briefing options.
export async function POST() {
  return Response.json({ patterns: mockPatterns, options: mockTeacherOptions });
}
