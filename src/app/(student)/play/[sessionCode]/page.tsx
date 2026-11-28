import { Suspense } from "react";
import PlayClient from "./PlayClient";

type Params = Promise<{ sessionCode: string }>;

// Server wrapper: params is runtime data, so it's read inside <Suspense> (Cache Components).
export default function PlayPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={null}>
      <Session params={params} />
    </Suspense>
  );
}

async function Session({ params }: { params: Params }) {
  const { sessionCode } = await params;
  return <PlayClient sessionCode={sessionCode} />;
}
