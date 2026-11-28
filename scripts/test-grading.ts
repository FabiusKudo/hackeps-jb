/**
 * Smoke-test for gradeAttempt and isCorrect.
 * Run with: npx tsx scripts/test-grading.ts
 */
import { gradeAttempt, isCorrect } from "../src/lib/grading";
import { mockExercises } from "../src/mocks";

let pass = 0;
let fail = 0;

function assert(label: string, got: unknown, expected: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(expected);
  if (ok) {
    console.log(`  ✓ ${label}`);
    pass++;
  } else {
    console.error(`  ✗ ${label}`);
    console.error(`    expected: ${JSON.stringify(expected)}`);
    console.error(`    got:      ${JSON.stringify(got)}`);
    fail++;
  }
}

const parsons = mockExercises.find((e) => e.kind === "parsons")!;
const findBug = mockExercises.find((e) => e.kind === "find_bug")!;
const predict = mockExercises.find((e) => e.kind === "predict_output")!;

console.log("— Parsons —");
const correctOrder = parsons.lines.map((_, i) => i);
assert("correct order → correct", gradeAttempt(parsons, correctOrder).correct, true);
assert("reversed → wrong", gradeAttempt(parsons, [...correctOrder].reverse()).correct, false);
assert("wrong has detail", typeof gradeAttempt(parsons, [1, 0, 2, 3, 4, 5]).detail, "string");
assert("isCorrect correct", isCorrect(parsons, correctOrder), true);
assert("isCorrect wrong length", isCorrect(parsons, [0]), false);

console.log("— FindBug —");
assert("correct bugLine", gradeAttempt(findBug, { line: findBug.bugLine }).correct, true);
assert("wrong line → wrong", gradeAttempt(findBug, { line: 0 }).correct, false);
assert("wrong line detail includes line number", gradeAttempt(findBug, { line: 0 }).detail?.includes("1"), true);
assert("missing line", gradeAttempt(findBug, {}).correct, false);

console.log("— PredictOutput —");
assert("exact match", gradeAttempt(predict, { output: predict.expectedOutput }).correct, true);
assert("trailing newline OK", gradeAttempt(predict, { output: predict.expectedOutput + "\n" }).correct, true);
assert("wrong output", gradeAttempt(predict, { output: "5\nFalse" }).correct, false);
assert("empty string", gradeAttempt(predict, { output: "" }).correct, false);
assert("empty detail", (gradeAttempt(predict, { output: "" }).detail?.length ?? 0) > 0, true);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
