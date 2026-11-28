import { connection } from "next/server";
import { Suspense } from "react";
import { NewSession } from "@/components/teacher/NewSession";
import { getExercises } from "@/lib/db";

export default function NewSessionPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-muted-foreground">Loading exercise library…</p>}>
      <Loader />
    </Suspense>
  );
}

async function Loader() {
  await connection();
  return <NewSession library={await getExercises()} />;
}
