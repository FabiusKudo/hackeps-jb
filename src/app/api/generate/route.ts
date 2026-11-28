import { mockExercises } from "@/mocks";

// Stub: returns the mock exercises as "generated" variants.
export async function POST() {
  return Response.json({ exercises: mockExercises });
}
