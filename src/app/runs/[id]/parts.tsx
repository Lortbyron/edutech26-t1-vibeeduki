"use client";

export function StudentTag({ id, color }: { id: string; color: (s: string) => string }) {
  const c = color(id);
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${c === "a" ? "bg-sa-soft text-sa" : "bg-sb-soft text-sb"}`}>{id}</span>;
}

export function Refs({ cur = [], hist = [], openEv }: { cur?: string[]; hist?: string[]; openEv: (id: string) => void }) {
  if (!cur.length && !hist.length) return <span className="text-xs text-muted">sin referencias</span>;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {cur.map((r) => <button key={r} onClick={() => openEv(r)} className="rounded-md bg-polvo px-1.5 py-0.5 font-mono text-[11px] hover:bg-ink hover:text-crema">{r.split(":")[1] ?? r}</button>)}
      {hist.map((r) => <button key={r} onClick={() => openEv(r)} className="rounded-md border border-dashed border-gris bg-crema px-1.5 py-0.5 font-mono text-[11px] text-muted hover:border-ink hover:text-ink" title="evidencia histórica">↺ {r}</button>)}
    </span>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-[18px] border border-line bg-card p-5 ${className}`}>{children}</div>;
}

export const DIM_ES: Record<string, string> = {
  comprehension: "Comprensión",
  expression: "Expresión",
  vocabulary: "Vocabulario",
  functional_grammar: "Gramática funcional",
  discourse: "Discurso",
  interaction: "Interacción",
  communicative_strategies: "Estrategias comunicativas",
  autonomy_transfer: "Autonomía / transferencia",
};

export const STATUS_ES: Record<string, { label: string; cls: string }> = {
  no_evidence: { label: "Sin evidencia", cls: "bg-crema text-muted border-gris border-dashed" },
  supported: { label: "Con apoyo", cls: "bg-miel text-sb border-miel" },
  situated_own_use: { label: "Uso propio situado", cls: "bg-ok-soft text-ok border-ok-soft" },
  independent_observed: { label: "Independiente observado", cls: "bg-polvo text-ink border-polvo" },
  transfer_observed: { label: "Transferencia observada", cls: "bg-ink text-crema border-ink" },
};
