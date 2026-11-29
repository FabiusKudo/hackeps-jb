"use client";

import { useEffect, useState } from "react";
import ParsonsExercise from "@/components/exercises/ParsonsExercise";
import FindBugExercise from "@/components/exercises/FindBugExercise";
import PredictOutputExercise from "@/components/exercises/PredictOutputExercise";
import type { Exercise, Session } from "@/lib/types";
import { mockExercises, mockSession } from "@/mocks";

// ── types ─────────────────────────────────────────────────────────────────────

type Student = { id: string; name: string };
type Lang = "English" | "Español" | "Català";

// ── helpers ───────────────────────────────────────────────────────────────────

function loadStudentId(code: string): string | null {
  try {
    return localStorage.getItem(`studentId:${code}`);
  } catch {
    return null;
  }
}

function saveStudentId(code: string, id: string) {
  try {
    localStorage.setItem(`studentId:${code}`, id);
  } catch {
    // ignore
  }
}

function loadStudentName(code: string): string | null {
  try {
    return localStorage.getItem(`studentName:${code}`);
  } catch {
    return null;
  }
}

function saveStudentName(code: string, name: string) {
  try {
    localStorage.setItem(`studentName:${code}`, name);
  } catch {
    // ignore
  }
}

// ── NameEntry ─────────────────────────────────────────────────────────────────

function NameEntry({
  sessionCode,
  onEnter,
}: {
  sessionCode: string;
  onEnter: (student: Student) => void;
}) {
  const [value, setValue] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join(name: string) {
    setJoining(true);
    setError(null);
    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionCode, name }),
      });
      const data = (await res.json().catch(() => null)) as (Student & { error?: string }) | null;
      if (!res.ok || !data?.id) throw new Error(data?.error ?? "Could not join. Try again.");
      saveStudentId(sessionCode, data.id);
      saveStudentName(sessionCode, data.name);
      onEnter({ id: data.id, name: data.name });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not join. Try again.");
      setJoining(false);
    }
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="inline-block rounded-full bg-blue-100 dark:bg-blue-900 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-blue-700 dark:text-blue-300">
            Session {sessionCode}
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Join the class</h1>
          <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
            Enter your name to start the exercises.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const name = value.trim();
            if (name && !joining) void join(name);
          }}
          className="flex flex-col gap-3"
        >
          <input
            type="text"
            autoFocus
            placeholder="Your name"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 px-4 py-3 text-base placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={!value.trim() || joining}
            className="rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:bg-blue-800 disabled:opacity-40 transition-colors"
          >
            {joining ? "Joining…" : "Start"}
          </button>
          {error && (
            <p role="alert" className="text-center text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

// ── Progress bar ──────────────────────────────────────────────────────────────

function ProgressBar({
  total,
  current,
  done,
}: {
  total: number;
  current: number;
  done: number;
}) {
  return (
    <div
      className="flex gap-1"
      role="progressbar"
      aria-valuenow={done}
      aria-valuemax={total}
      aria-label="Exercise progress"
    >
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className={[
            "h-1.5 flex-1 rounded-full transition-colors",
            i < done
              ? "bg-green-500"
              : i === current
              ? "bg-blue-500"
              : "bg-neutral-200 dark:bg-neutral-700",
          ].join(" ")}
        />
      ))}
    </div>
  );
}

// ── Language selector ─────────────────────────────────────────────────────────

function LangSelector({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) {
  const langs: Lang[] = ["English", "Español", "Català"];
  return (
    <div className="flex gap-1" role="group" aria-label="Language">
      {langs.map((l) => (
        <button
          key={l}
          onClick={() => onChange(l)}
          className={[
            "rounded px-2 py-0.5 text-xs font-medium transition-colors",
            value === l
              ? "bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300"
              : "text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300",
          ].join(" ")}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

// ── ExerciseRenderer ─────────────────────────────────────────────────────────

function ExerciseRenderer({
  exercise,
  studentId,
  studentName,
  sessionCode,
  language,
  onComplete,
}: {
  exercise: Exercise;
  studentId: string;
  studentName: string;
  sessionCode: string;
  language: Lang;
  onComplete: () => void;
}) {
  const sharedProps = {
    exercise,
    studentId,
    studentName,
    sessionCode,
    language,
    onComplete,
  };

  switch (exercise.kind) {
    case "parsons":
      return <ParsonsExercise key={exercise.id} {...sharedProps} />;
    case "find_bug":
      return <FindBugExercise key={exercise.id} {...sharedProps} />;
    case "predict_output":
      return <PredictOutputExercise key={exercise.id} {...sharedProps} />;
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

type SessionData = { session: Session; exercises: Exercise[] };

export default function PlayClient({ sessionCode: rawCode }: { sessionCode: string }) {
  const sessionCode = rawCode.toUpperCase();

  const [student, setStudent] = useState<Student | null>(() => {
    const savedId = loadStudentId(sessionCode);
    const savedName = loadStudentName(sessionCode);
    if (savedId && savedName) return { id: savedId, name: savedName };
    return null;
  });
  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [doneSet, setDoneSet] = useState<Set<number>>(new Set());
  const [language, setLanguage] = useState<Lang>("English");

  // Load session when student is set
  useEffect(() => {
    if (!student) return;

    async function load() {
      try {
        const res = await fetch(`/api/sessions/${sessionCode}`);
        if (res.ok) {
          const data = (await res.json()) as SessionData;
          setSessionData(data);
        } else {
          // Fall back to mock so the demo always works
          setSessionData({ session: mockSession, exercises: mockExercises });
        }
      } catch {
        setSessionData({ session: mockSession, exercises: mockExercises });
      }
    }

    void load();
  }, [student, sessionCode]);

  // ── not joined ─────────────────────────────────────────────────────────────
  if (!student) {
    return (
      <NameEntry
        sessionCode={sessionCode}
        onEnter={(s) => {
          setStudent(s);
        }}
      />
    );
  }

  const { id: studentId, name: studentName } = student;

  // ── loading ────────────────────────────────────────────────────────────────
  if (!sessionData) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <div className="text-center">
          <div
            className="inline-block w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-3"
            aria-hidden
          />
          <p className="text-sm text-neutral-500">Loading exercises…</p>
        </div>
      </div>
    );
  }

  const { exercises } = sessionData;

  if (exercises.length === 0) {
    return (
      <div className="flex min-h-svh items-center justify-center px-6">
        <p className="text-sm text-neutral-500">No exercises in this session yet.</p>
      </div>
    );
  }

  // ── all done ───────────────────────────────────────────────────────────────
  if (doneSet.size >= exercises.length) {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <div className="rounded-xl border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950 px-6 py-10 text-center">
          <div className="text-5xl mb-4" aria-hidden>
            🎉
          </div>
          <h2 className="text-xl font-bold text-green-800 dark:text-green-200">All done!</h2>
          <p className="mt-2 text-sm text-green-700 dark:text-green-300">
            Great work, {studentName}. Your teacher can see your progress.
          </p>
          <p className="mt-4 text-xs text-green-600 dark:text-green-400">
            {exercises.length} exercise{exercises.length !== 1 ? "s" : ""} completed
          </p>
        </div>
      </main>
    );
  }

  const exercise = exercises[currentIdx];
  const isCurrentDone = doneSet.has(currentIdx);

  return (
    <main className="mx-auto max-w-md px-4 py-6">
      {/* top bar */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-xs font-medium text-neutral-400 uppercase tracking-wide">
            {sessionCode}
          </span>
          <span className="mx-1 text-xs text-neutral-300" aria-hidden>
            ·
          </span>
          <span className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
            {studentName}
          </span>
        </div>
        <LangSelector value={language} onChange={setLanguage} />
      </div>

      {/* progress */}
      <div className="mb-5">
        <ProgressBar total={exercises.length} current={currentIdx} done={doneSet.size} />
        <p className="mt-1 text-xs text-neutral-400 text-right">
          {currentIdx + 1} / {exercises.length}
        </p>
      </div>

      {/* exercise */}
      <ExerciseRenderer
        exercise={exercise}
        studentId={studentId}
        studentName={studentName}
        sessionCode={sessionCode}
        language={language}
        onComplete={() => {
          setDoneSet((prev) => new Set([...prev, currentIdx]));
        }}
      />

      {/* navigation */}
      <div className="mt-6 flex gap-2">
        <button
          onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
          disabled={currentIdx === 0}
          className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-4 py-3 text-sm font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-30 transition-colors"
          aria-label="Previous exercise"
        >
          ← Prev
        </button>
        <button
          onClick={() => {
            if (currentIdx < exercises.length - 1) {
              setCurrentIdx((i) => i + 1);
            } else if (isCurrentDone) {
              // trigger all-done by marking a sentinel
              setDoneSet((prev) => new Set([...prev, currentIdx]));
            }
          }}
          disabled={!isCurrentDone && currentIdx === exercises.length - 1}
          className={[
            "flex-1 rounded-lg px-4 py-3 text-sm font-semibold transition-colors",
            isCurrentDone
              ? "bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800"
              : "border border-neutral-200 dark:border-neutral-700 text-neutral-400 dark:text-neutral-500 cursor-default opacity-40",
          ].join(" ")}
          aria-label={currentIdx === exercises.length - 1 ? "Finish" : "Next exercise"}
        >
          {currentIdx === exercises.length - 1 ? "Finish" : "Next →"}
        </button>
      </div>
    </main>
  );
}
