import { Suspense } from "react";

export default function PlayPage(props: PageProps<"/play/[sessionCode]">) {
  return (
    <main className="mx-auto max-w-md p-6">
      <Suspense fallback={<h1 className="text-xl font-semibold">Joining…</h1>}>
        <SessionHeader params={props.params} />
      </Suspense>
      <p className="text-muted-foreground">Placeholder.</p>
    </main>
  );
}

async function SessionHeader({ params }: Pick<PageProps<"/play/[sessionCode]">, "params">) {
  const { sessionCode } = await params;
  return <h1 className="text-xl font-semibold">Session {sessionCode}</h1>;
}
