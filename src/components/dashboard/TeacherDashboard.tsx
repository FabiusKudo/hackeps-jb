"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { OptionDecision } from "@/lib/db";
import { subscribeToAttempts } from "@/lib/realtime";
import type { DashboardSnapshot, Exercise, DashboardOption } from "@/lib/types";
import { ClassCounters } from "./ClassCounters";
import { ClassPatternsPanel } from "./ClassPatternsPanel";
import { PlanForTomorrow } from "./PlanForTomorrow";
import { Button } from "@/components/ui/button";
import { StudentDrawer } from "./StudentDrawer";
import { StudentGrid } from "./StudentGrid";
import { TeacherOptionsPanel } from "./TeacherOptionsPanel";

const POLL_MS = 5000;

export function TeacherDashboard({
  initial,
  exercises,
}: {
  initial: DashboardSnapshot;
  exercises: Exercise[];
}) {
  const [snapshot, setSnapshot] = useState(initial);
  const [stale, setStale] = useState(false);
  const [selectedPattern, setSelectedPattern] = useState<string | null>(null);
  const [openStudent, setOpenStudent] = useState<string | null>(null);
  const closeDrawer = useCallback(() => setOpenStudent(null), []);
  const sessionCode = initial.sessionCode;

  // Bumped on every teacher decision so a poll that started earlier can't overwrite it.
  const mutationSeq = useRef(0);

  const refresh = useCallback(async () => {
    const seqAtStart = mutationSeq.current;
    try {
      const res = await fetch(`/api/dashboard?session=${encodeURIComponent(sessionCode)}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(String(res.status));
      const next = (await res.json()) as DashboardSnapshot;
      if (seqAtStart !== mutationSeq.current) return;
      setSnapshot(next);
      setStale(false);
    } catch {
      setStale(true); // keep showing the last good data
    }
  }, [sessionCode]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  // Live push: refresh right away when an attempt is added or re-tagged (debounced; polling stays as fallback).
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const kick = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void refresh(), 300);
    };
    const unsubscribe = subscribeToAttempts(sessionCode, { onInsert: kick, onUpdate: kick });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [refresh, sessionCode]);

  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const refreshInsights = useCallback(async () => {
    setRefreshing(true);
    setRefreshError(false);
    try {
      const res = await fetch("/api/insights/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionCode, force: true }),
      });
      if (!res.ok) throw new Error(String(res.status));
      await refresh();
    } catch {
      setRefreshError(true);
    } finally {
      setRefreshing(false);
    }
  }, [refresh, sessionCode]);

  const decide = useCallback(
    async (optionId: string, decision: OptionDecision) => {
      mutationSeq.current += 1;
      const res = await fetch("/api/options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionCode, optionId, decision }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const updated = (await res.json()) as DashboardOption;
      mutationSeq.current += 1; // also discard polls that started while the POST was in flight
      setSnapshot((s) => ({
        ...s,
        options: s.options.map((o) => (o.id === updated.id ? updated : o)),
      }));
    },
    [sessionCode],
  );

  const names = useMemo(
    () => new Map(snapshot.diagnoses.map((d) => [d.studentId, d.name])),
    [snapshot.diagnoses],
  );

  const openSummary = snapshot.diagnoses.find((d) => d.studentId === openStudent);
  const pattern = snapshot.patterns.find((p) => p.misconception === selectedPattern);
  const highlighted = pattern ? new Set(pattern.studentIds) : null;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-sm text-muted-foreground">Session</p>
          <h1 className="font-mono text-2xl font-semibold tracking-wide">{sessionCode}</h1>
          {snapshot.session?.title && <p className="text-sm">{snapshot.session.title}</p>}
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {stale ? (
            <span className="text-destructive">Connection lost. Showing last update</span>
          ) : (
            "Live"
          )}{" "}
          · updated{" "}
          {/* Locale/timezone differ between server and browser, so skip the hydration check. */}
          <time dateTime={snapshot.generatedAt} suppressHydrationWarning>
            {new Date(snapshot.generatedAt).toLocaleTimeString()}
          </time>
        </p>
      </header>

      <ClassCounters students={snapshot.diagnoses} exerciseCount={snapshot.session?.exerciseIds.length ?? 0} />

      <StudentGrid diagnoses={snapshot.diagnoses} highlighted={highlighted} onOpen={setOpenStudent} />

      {openStudent && openSummary && (
        <StudentDrawer
          student={openSummary}
          attempts={snapshot.recentAttempts.filter((a) => a.studentId === openStudent)}
          diagnosis={snapshot.insights?.diagnoses.find((d) => d.studentId === openStudent)}
          exercises={exercises}
          onClose={closeDrawer}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ClassPatternsPanel
          patterns={snapshot.patterns}
          exercises={exercises}
          names={names}
          selected={pattern ? selectedPattern : null}
          onSelect={setSelectedPattern}
        />
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" disabled={refreshing} onClick={refreshInsights}>
              {refreshing ? "Refreshing…" : "Refresh insights"}
            </Button>
            {refreshError && <span role="alert" className="text-xs text-destructive">Could not refresh. Showing earlier suggestions.</span>}
          </div>
          <TeacherOptionsPanel options={snapshot.options} names={names} onDecide={decide} />
        </div>
      </div>
      <PlanForTomorrow sessionCode={sessionCode} title={snapshot.session?.title} options={snapshot.options} names={names} />
    </main>
  );
}
