import type { Exercise } from "@/lib/types";

export const mockExercises: Exercise[] = [
  {
    id: "ex-parsons-sum-evens",
    kind: "parsons",
    title: "Sum the even numbers",
    concept: "loops",
    language: "python",
    lines: [
      "def sum_evens(numbers):",
      "    total = 0",
      "    for n in numbers:",
      "        if n % 2 == 0:",
      "            total += n",
      "    return total",
    ],
  },
  {
    id: "ex-findbug-find-max",
    kind: "find_bug",
    title: "Why does find_max crash?",
    concept: "indexing",
    language: "python",
    lines: [
      "def find_max(numbers):",
      "    best = numbers[0]",
      "    for i in range(1, len(numbers) + 1):",
      "        if numbers[i] > best:",
      "            best = numbers[i]",
      "    return best",
    ],
    bugLine: 2,
  },
  {
    id: "ex-predict-list-alias",
    kind: "predict_output",
    title: "What does this print?",
    concept: "references",
    language: "python",
    lines: [
      "a = [1, 2, 3]",
      "b = a",
      "b.append(4)",
      "print(len(a))",
      "print(a == b)",
    ],
    expectedOutput: "4\nTrue",
  },
];
