"use client";

import { useState } from "react";
import ParsonsExercise from "@/components/exercises/ParsonsExercise";
import { mockExercises } from "@/mocks";

// The first Parsons exercise from mocks
const PARSONS_EXERCISE = mockExercises.find((e) => e.kind === "parsons")!;

// ── Name entry ────────────────────────────────────────────────────────────────

function NameEntry({
  sessionCode,
  onEnter,
}: {
  sessionCode: string;
  onEnter: (name: string) => void;
}) {
  const [value, setValue] = useState("");

  return (
    <div className="flex min-h-svh flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="inline-block rounded-full bg-blue-100 dark:bg-blue-900 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-blue-700 dark:text-blue-300">
            Session {sessionCode}
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Join the class</h1>
          <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
            Enter your name to start the exercise.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const name = value.trim();
            if (name) onEnter(name);
          }}
          className="flex flex-col gap-3"
        >
          <input
            type="text"
            autoFocus
            placeholder="Your name"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 px-4 py-3 text-base placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
          />
          <button
            type="submit"
            disabled={!value.trim()}
            className="rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:bg-blue-800 disabled:opacity-40 transition-colors"
          >
            Start
          </button>
        </form>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function PlayClient({ sessionCode }: { sessionCode: string }) {
  const [studentName, setStudentName] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  if (!studentName) {
    return <NameEntry sessionCode={sessionCode} onEnter={setStudentName} />;
  }

  // Derive a stable student id from name + session (mock only; Supabase will assign real ids)
  const studentId = `stu-${studentName.toLowerCase().replace(/\s+/g, "-")}-${sessionCode}`;

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      {/* session bar */}
      <div className="mb-6 flex items-center justify-between">
        <span className="text-xs font-medium text-neutral-400 uppercase tracking-wide">
          Session {sessionCode}
        </span>
        <span className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
          {studentName}
        </span>
      </div>

      {completed ? (
        <div className="rounded-xl border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950 px-6 py-10 text-center">
          <div className="text-4xl mb-3">🎉</div>
          <h2 className="text-xl font-bold text-green-800 dark:text-green-200">All done!</h2>
          <p className="mt-2 text-sm text-green-700 dark:text-green-300">
            Great work, {studentName}. Your teacher can see your progress.
          </p>
        </div>
      ) : (
        <ParsonsExercise
          key={PARSONS_EXERCISE.id}
          exercise={PARSONS_EXERCISE}
          studentId={studentId}
          studentName={studentName}
          sessionCode={sessionCode}
          onComplete={() => setCompleted(true)}
        />
      )}
    </main>
  );
}
