import { Suspense } from "react";
import RunView from "./RunView";

async function Run({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const vista = typeof sp.vista === "string" ? sp.vista : undefined;
  return <RunView id={id} vista={vista} />;
}

export default function RunPage({ params, searchParams }: PageProps<"/runs/[id]">) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-6xl px-4 py-6 text-muted">Cargando…</main>}>
      <Run params={params} searchParams={searchParams} />
    </Suspense>
  );
}
