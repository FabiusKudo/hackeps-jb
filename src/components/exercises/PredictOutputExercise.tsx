"use client";

import { useCallback, useRef, useState } from "react";
import type { Attempt, Exercise, Hint } from "@/lib/types";

interface Props {
  exercise: Exercise;
  studentId: string;
  studentName?: string;
  sessionCode: string;
  language?: string;
  onComplete?: (correct: boolean) => void;
}

type Status = "idle" | "correct" | "wrong";

export default function PredictOutputExercise({
  exercise,
  studentId,
  studentName,
  sessionCode,
  language = "English",
  onComplete,
}: Props) {
  const [output, setOutput] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [detail, setDetail] = useState<string | null>(null);
  const [hint, setHint] = useState<Hint | null>(null);
  const [hintLevel, setHintLevel] = useState<1 | 2 | 3>(1);
  const [hintLoading, setHintLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [explainQ, setExplainQ] = useState<string | null>(null);
  const [explanation, setExplanation] = useState("");
  const submitLock = useRef(false);

  const done = status === "correct";

  const handleCheck = useCallback(async () => {
    if (submitLock.current || submitting || !output.trim()) return;
    submitLock.current = true;
    setSubmitting(true);

    const answer = { output: output.trim() };
    let correct = false;
    let serverDetail: string | undefined;

    try {
      const res = await fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseId: exercise.id,
          studentId,
          studentName,
          sessionCode,
          answer,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as Attempt & { detail?: string };
        correct = data.correct;
        serverDetail = data.detail;
      } else {
        // local fallback: normalize and compare
        const normalize = (s: string) =>
          s.replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").trim();
        correct =
          exercise.expectedOutput !== undefined &&
          normalize(output.trim()) === normalize(exercise.expectedOutput);
      }
    } catch {
      const normalize = (s: string) =>
        s.replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").trim();
      correct =
        exercise.expectedOutput !== undefined &&
        normalize(output.trim()) === normalize(exercise.expectedOutput);
    }

    setStatus(correct ? "correct" : "wrong");
    setDetail(serverDetail ?? null);
    setSubmitting(false);
    submitLock.current = false;

    if (correct) {
      onComplete?.(true);
      try {
        const res = await fetch("/api/hint", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            exerciseId: exercise.id,
            studentId,
            sessionCode,
            answer,
            language,
            mode: "explain",
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as Hint & { question?: string };
          setExplainQ(data.question ?? data.text ?? null);
        }
      } catch {
        setExplainQ("Why do you think the output is what it is? Can you trace through the code?");
      }
    }
  }, [submitting, output, exercise, studentId, studentName, sessionCode, language, onComplete]);

  const handleHint = useCallback(async () => {
    if (hintLoading || hintLevel > 3) return;
    setHintLoading(true);

    try {
      const res = await fetch("/api/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseId: exercise.id,
          studentId,
          sessionCode,
          answer: { output: output.trim() },
          language,
        }),
      });
      if (!res.ok) throw new Error("hint failed");
      const data: Hint = await res.json();
      setHint(data);
      if (data.level > hintLevel) setHintLevel(data.level as 1 | 2 | 3);
    } catch {
      setHint({ level: hintLevel, text: "Try running the code mentally, line by line. What is each variable equal to?" });
    } finally {
      setHintLoading(false);
    }
  }, [hintLoading, hintLevel, output, exercise.id, studentId, sessionCode, language]);

  const handleExplainSubmit = useCallback(async () => {
    if (!explanation.trim()) return;
    try {
      await fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseId: exercise.id,
          studentId,
          studentName,
          sessionCode,
          answer: { output: output.trim(), explanation: explanation.trim() },
        }),
      });
    } catch {
      // best effort
    }
    setExplainQ(null);
  }, [explanation, exercise.id, studentId, studentName, sessionCode, output]);

  return (
    <div className="flex flex-col gap-4">
      {/* header */}
      <div>
        <span className="text-xs font-medium uppercase tracking-wide text-purple-600 dark:text-purple-400">
          Predict Output · {exercise.concept}
        </span>
        <h2 className="mt-0.5 text-lg font-semibold leading-snug">{exercise.title}</h2>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Read the code below and type what you think it will print.
        </p>
      </div>

      {/* code block (read-only) */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 overflow-hidden">
        {exercise.lines.map((line, idx) => (
          <div
            key={idx}
            className="flex items-center gap-3 px-3 py-2 font-mono text-sm border-b border-neutral-100 dark:border-neutral-800 last:border-b-0 bg-neutral-50 dark:bg-neutral-900"
          >
            <span
              className="shrink-0 w-5 text-center text-xs text-neutral-300 dark:text-neutral-600 select-none"
              aria-hidden
            >
              {idx + 1}
            </span>
            <code className="whitespace-pre">{line}</code>
          </div>
        ))}
      </div>

      {/* output textarea */}
      {!done && (
        <div>
          <label
            htmlFor="predict-output"
            className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1"
          >
            Your predicted output
          </label>
          <textarea
            id="predict-output"
            value={output}
            onChange={(e) => {
              setOutput(e.target.value);
              if (status === "wrong") setStatus("idle");
            }}
            placeholder={"Type the output here...\n(one line per print statement)"}
            rows={4}
            spellCheck={false}
            className="w-full rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 px-3 py-2.5 font-mono text-sm placeholder:text-neutral-400 placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-purple-400 resize-none"
          />
        </div>
      )}

      {/* feedback */}
      {status === "correct" && (
        <div className="rounded-lg bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 px-4 py-3 text-sm text-green-800 dark:text-green-200 font-medium">
          Exactly right! You read the code correctly.
        </div>
      )}
      {status === "wrong" && (
        <div className="rounded-lg bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-800 dark:text-red-200">
          {detail ?? "That's not quite right — trace through the code step by step."}
        </div>
      )}

      {/* explain-why (after correct) */}
      {done && explainQ && (
        <div className="rounded-lg bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 px-4 py-3 flex flex-col gap-2">
          <p className="text-sm font-medium text-blue-800 dark:text-blue-200">{explainQ}</p>
          <textarea
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Write your explanation here…"
            rows={3}
            className="w-full rounded-lg border border-blue-200 dark:border-blue-700 bg-white dark:bg-neutral-900 px-3 py-2 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none"
          />
          <button
            onClick={handleExplainSubmit}
            disabled={!explanation.trim()}
            className="self-end rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 transition-colors"
          >
            Submit
          </button>
        </div>
      )}

      {/* hint box */}
      {hint && (
        <div className="rounded-lg bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
          <div className="flex gap-1 mb-1">
            {([1, 2, 3] as const).map((l) => (
              <span
                key={l}
                className={[
                  "inline-block w-2 h-2 rounded-full",
                  hint.level >= l ? "bg-amber-500" : "bg-amber-200 dark:bg-amber-800",
                ].join(" ")}
                aria-hidden
              />
            ))}
            <span className="ml-1 text-xs text-amber-700 dark:text-amber-300">Hint {hint.level} of 3</span>
          </div>
          {hint.text}
        </div>
      )}

      {/* actions */}
      {!done && (
        <div className="flex gap-2">
          <button
            onClick={handleCheck}
            disabled={submitting || !output.trim()}
            className="flex-1 rounded-lg bg-purple-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-purple-700 active:bg-purple-800 disabled:opacity-40 transition-colors"
          >
            {submitting ? "Checking…" : "Check my answer"}
          </button>
          <button
            onClick={handleHint}
            disabled={hintLoading || hintLevel > 3}
            className="rounded-lg border border-amber-300 dark:border-amber-700 px-4 py-3 text-sm font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950 disabled:opacity-40 transition-colors"
            aria-label="Get a hint"
          >
            {hintLoading ? "…" : hintLevel > 3 ? "No more hints" : "Hint"}
          </button>
        </div>
      )}
    </div>
  );
}
