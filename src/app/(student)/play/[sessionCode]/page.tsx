import { Suspense } from "react";
import PlayClient from "./PlayClient";

// Server wrapper: params is runtime data, so it's read inside <Suspense> (Cache Components).
export default function PlayPage(props: PageProps<"/play/[sessionCode]">) {
  return (
    <Suspense fallback={null}>
      <Session params={props.params} />
    </Suspense>
  );
}

async function Session({ params }: Pick<PageProps<"/play/[sessionCode]">, "params">) {
  const { sessionCode } = await params;
  return <PlayClient sessionCode={sessionCode} />;
}
