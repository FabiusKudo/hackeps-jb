"use client";

import { useCallback, useRef, useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Attempt, Exercise, Hint } from "@/lib/types";

// ── types ────────────────────────────────────────────────────────────────────

interface Props {
  exercise: Exercise;
  studentId: string;
  studentName?: string; // shown on the teacher dashboard
  sessionCode: string;
  language?: string;
  onComplete?: (correct: boolean) => void;
}

interface LineItem {
  id: string; // stable key
  index: number; // original index in exercise.lines
}

type Status = "idle" | "correct" | "wrong";

// ── helpers ──────────────────────────────────────────────────────────────────

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeItems(lines: string[]): LineItem[] {
  return shuffle(lines.map((_, i) => ({ id: `line-${i}`, index: i })));
}

// ── SortableLine ─────────────────────────────────────────────────────────────

function SortableLine({
  item,
  text,
  disabled,
}: {
  item: LineItem;
  text: string;
  disabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id, disabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  // Count leading spaces for visual indentation (4 spaces = 1 level)
  const indent = text.match(/^( *)/)?.[1].length ?? 0;
  const level = Math.floor(indent / 4);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={[
        "flex items-center gap-2 rounded-lg border px-3 py-2.5 font-mono text-sm select-none",
        "bg-white dark:bg-neutral-900",
        isDragging
          ? "shadow-lg border-blue-400 dark:border-blue-500 z-10 opacity-90"
          : "border-neutral-200 dark:border-neutral-700",
        disabled ? "cursor-default" : "cursor-grab active:cursor-grabbing",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* drag handle */}
      <span
        className="text-neutral-300 dark:text-neutral-600 shrink-0"
        aria-hidden
      >
        ⠿
      </span>
      {/* indentation markers */}
      {Array.from({ length: level }).map((_, i) => (
        <span
          key={i}
          className="shrink-0 w-4 border-l border-neutral-200 dark:border-neutral-700"
        />
      ))}
      <code className="whitespace-pre">{text.trimStart()}</code>
    </div>
  );
}

// ── ParsonsExercise ───────────────────────────────────────────────────────────

export default function ParsonsExercise({
  exercise,
  studentId,
  studentName,
  sessionCode,
  language = "English",
  onComplete,
}: Props) {
  const [items, setItems] = useState<LineItem[]>(() => makeItems(exercise.lines));
  const [status, setStatus] = useState<Status>("idle");
  const [hint, setHint] = useState<Hint | null>(null);
  const [hintLevel, setHintLevel] = useState<1 | 2 | 3>(1);
  const [hintLoading, setHintLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);

  // State resets when the exercise changes because the parent renders this with key={exercise.id}.

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (over && active.id !== over.id) {
        setItems((prev) => {
          const oldIndex = prev.findIndex((i) => i.id === active.id);
          const newIndex = prev.findIndex((i) => i.id === over.id);
          return arrayMove(prev, oldIndex, newIndex);
        });
      }
      // Clear feedback on reorder so student sees fresh state
      if (status === "wrong") setStatus("idle");
    },
    [status],
  );

  const handleCheck = useCallback(async () => {
    if (submitLock.current || submitting) return;
    submitLock.current = true;
    setSubmitting(true);

    const answer = items.map((i) => i.index); // student's order as original indices
    let correct = answer.every((v, i) => v === i); // local check, used only if the server is unreachable

    // The server grades and records the attempt (and its hintsUsed), so the teacher dashboard sees it.
    try {
      const res = await fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exerciseId: exercise.id, studentId, studentName, sessionCode, answer }),
      });
      if (res.ok) correct = ((await res.json()) as Attempt).correct;
    } catch {
      /* offline: keep the local result so the student isn't blocked */
    }

    setStatus(correct ? "correct" : "wrong");

    setSubmitting(false);
    submitLock.current = false;

    if (correct) onComplete?.(true);
  }, [items, exercise.id, studentId, studentName, sessionCode, submitting, onComplete]);

  const handleHint = useCallback(async () => {
    if (hintLoading) return;
    setHintLoading(true);

    const answer = items.map((i) => i.index);

    try {
      const res = await fetch("/api/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // The server picks the level from how many hints this student already used here.
        body: JSON.stringify({ exerciseId: exercise.id, studentId, sessionCode, answer, language }),
      });
      if (!res.ok) throw new Error("hint failed");
      const data: Hint = await res.json();
      setHint(data);
      setHintLevel(data.level); // hintsUsed is counted server-side and stored with each attempt
    } catch {
      setHint({ level: hintLevel, text: "Think about which line should run first. What needs to exist before we can use it?" });
    } finally {
      setHintLoading(false);
    }
  }, [hintLoading, items, exercise.id, studentId, sessionCode, hintLevel, language]);

  const done = status === "correct";

  return (
    <div className="flex flex-col gap-4">
      {/* header */}
      <div>
        <span className="text-xs font-medium uppercase tracking-wide text-blue-600 dark:text-blue-400">
          Parsons · {exercise.concept}
        </span>
        <h2 className="mt-0.5 text-lg font-semibold leading-snug">{exercise.title}</h2>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Drag the lines into the correct order to build the{" "}
          <span className="font-medium">{exercise.language}</span> function.
        </p>
      </div>

      {/* drag area */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-1.5">
            {items.map((item) => (
              <SortableLine
                key={item.id}
                item={item}
                text={exercise.lines[item.index]}
                disabled={done}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {/* feedback banner */}
      {status === "correct" && (
        <div className="rounded-lg bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 px-4 py-3 text-sm text-green-800 dark:text-green-200 font-medium">
          Correct! Well done.
        </div>
      )}
      {status === "wrong" && (
        <div className="rounded-lg bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-800 dark:text-red-200">
          Not quite — try reordering the lines. Need a nudge? Use the hint button below.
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
            disabled={submitting}
            className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
          >
            {submitting ? "Checking…" : "Check my answer"}
          </button>
          <button
            onClick={handleHint}
            disabled={hintLoading || hintLevel > 3}
            className="rounded-lg border border-amber-300 dark:border-amber-700 px-4 py-2.5 text-sm font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950 active:bg-amber-100 disabled:opacity-50 transition-colors"
          >
            {hintLoading ? "…" : hintLevel > 3 ? "No more hints" : "I need a hint"}
          </button>
        </div>
      )}

      {done && (
        <button
          onClick={() => {
            setItems(makeItems(exercise.lines));
            setStatus("idle");
            setHint(null);
          }}
          className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 px-4 py-2.5 text-sm font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
        >
          Try again
        </button>
      )}
    </div>
  );
}
