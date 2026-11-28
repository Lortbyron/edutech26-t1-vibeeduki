import { Suspense } from "react";
import RunView from "./RunView";

async function Run({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RunView id={id} />;
}

export default function RunPage({ params }: PageProps<"/runs/[id]">) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-6xl px-4 py-6 text-muted">Cargando…</main>}>
      <Run params={params} />
    </Suspense>
  );
}
