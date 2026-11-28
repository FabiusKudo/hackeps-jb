import { connection } from "next/server";
import { Suspense } from "react";
import { TeacherDashboard } from "@/components/dashboard/TeacherDashboard";
import { getDashboard, getExercises } from "@/lib/db";

// /teacher/DEMO42 — one session's live dashboard.
export default function TeacherSessionPage({ params }: PageProps<"/teacher/[code]">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-muted-foreground">Loading class dashboard…</p>}>
      <Loader params={params} />
    </Suspense>
  );
}

async function Loader({ params }: Pick<PageProps<"/teacher/[code]">, "params">) {
  await connection(); // live data: never prerender
  const { code } = await params;
  const sessionCode = code.toUpperCase();
  const [initial, exercises] = await Promise.all([getDashboard(sessionCode), getExercises()]);
  return <TeacherDashboard initial={initial} exercises={exercises} />;
}
