// Fixed misconception taxonomy. Classification picks ONLY from this list, so tags cluster cleanly
// across students. Descriptions go into the classify prompt and can be shown to the teacher.
export const MISCONCEPTIONS = {
  off_by_one: "Boundary error: loop range, index or count is one too many or too few.",
  init_inside_loop: "Puts an accumulator/initialisation inside the loop, so it resets every iteration.",
  return_inside_loop: "Returns (or prints the result) inside the loop body instead of after it.",
  statement_outside_block: "Misreads indentation: a statement that belongs in a block is placed outside it, or vice versa.",
  condition_order: "Does the action before checking the condition (or checks after acting).",
  statement_order: "Steps in the wrong order without a more specific pattern (e.g. uses a value before computing it).",
  assign_vs_compare: "Confuses assignment (=) with comparison (==).",
  copy_vs_reference: "Thinks assigning a list/object makes a copy, so changes through one name don't affect the other.",
  symptom_not_cause: "Find-the-bug: points at the line where the error shows up, not the line that causes it.",
  type_confusion: "Mixes up types, e.g. string vs number, '1' + 1, integer vs float division.",
  print_vs_return: "Confuses printing a value with returning it.",
  output_format: "Right values but wrong output shape: quotes, brackets, line breaks, True/False capitalisation.",
  operator_meaning: "Misreads what an operator does (%, //, +=, and/or, not).",
} as const;

export type MisconceptionTag = keyof typeof MISCONCEPTIONS;
export const MISCONCEPTION_TAGS = Object.keys(MISCONCEPTIONS) as [MisconceptionTag, ...MisconceptionTag[]];

export const isMisconceptionTag = (s: string): s is MisconceptionTag => s in MISCONCEPTIONS;

export const misconceptionLabel = (tag: string) => tag.replaceAll("_", " ");
