import { connection } from "next/server";
import { Suspense } from "react";
import { TeacherDashboard } from "@/components/dashboard/TeacherDashboard";
import { getDashboard, getExercises } from "@/lib/db";
import { MOCK_SESSION_CODE } from "@/mocks";

// /teacher?session=DEMO42 — one session's live dashboard (defaults to the mock session).
export default function TeacherPage({ searchParams }: PageProps<"/teacher">) {
  return (
    <Suspense
      fallback={<p className="p-8 text-sm text-muted-foreground">Loading class dashboard…</p>}
    >
      <DashboardLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardLoader({ searchParams }: Pick<PageProps<"/teacher">, "searchParams">) {
  await connection(); // live data (timestamps, teacher decisions): never prerender
  const { session } = await searchParams;
  const sessionCode = typeof session === "string" && session ? session : MOCK_SESSION_CODE;
  const [initial, exercises] = await Promise.all([getDashboard(sessionCode), getExercises()]);
  return <TeacherDashboard initial={initial} exercises={exercises} />;
}
