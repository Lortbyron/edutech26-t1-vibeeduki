/* eslint-disable @next/next/no-img-element */
import Link from "next/link";

export type Pose = "base" | "mirando" | "pensando" | "sorprendido" | "flotando" | "durmiendo" | "curioso";

/** Estado del run → expresión de Shimi. Solo refleja el estado real; nunca lo decide. */
export const POSE_BY_STATUS: Record<string, Pose> = {
  queued: "mirando",
  running: "pensando",
  ready: "sorprendido",
  needs_review: "curioso",
  failed: "durmiendo",
  example_not_executed: "base",
};

export function Shimi({ pose, size = 96, float = true, className = "" }: { pose: Pose; size?: number; float?: boolean; className?: string }) {
  return (
    <span className={`inline-block ${float ? "shimi-float" : ""} ${className}`}>
      <img key={pose} src={`/shimi/${pose}.png`} alt={`Shimi ${pose}`} width={size} height={Math.round(size * 142 / 132)} className="shimi-pop block select-none" draggable={false} />
    </span>
  );
}

export function Logo() {
  return (
    <Link href="/" className="inline-block leading-none">
      <span className="block -rotate-4 font-display text-[34px] font-bold">shimi</span>
      <span className="eyebrow mt-1 block text-[11px]">Decision engine</span>
    </Link>
  );
}

/** Marco de la variante "Mesa del docente": barra lateral + contenido. */
export function AppShell({ nav, assistant, children }: { nav: React.ReactNode; assistant?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-4 sm:py-6">
      <div className="grid min-h-[calc(100vh-3rem)] overflow-hidden rounded-3xl border border-line bg-papel lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="no-print flex flex-col gap-5 border-b border-line bg-crema p-4 lg:sticky lg:top-0 lg:max-h-screen lg:border-r lg:border-b-0 lg:p-5">
          <div className="flex items-center justify-between gap-4 lg:block">
            <Logo />
          </div>
          <nav className="flex flex-wrap gap-1 lg:flex-col">{nav}</nav>
          {assistant && <div className="hidden rounded-2xl border border-dashed border-gris bg-papel p-3 text-center lg:mt-auto lg:block">{assistant}</div>}
        </aside>
        <main className="min-w-0 px-4 py-5 sm:px-8 sm:py-7">{children}</main>
      </div>
    </div>
  );
}

export function NavItem({ mark, label, active, done, href, onClick }: { mark: string; label: string; active?: boolean; done?: boolean; href?: string; onClick?: () => void }) {
  const cls = `flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors hover:bg-polvo/60 ${active ? "bg-polvo" : ""}`;
  const dot = (
    <span className={`grid h-[22px] w-[22px] flex-none place-items-center rounded-full border-[1.5px] border-ink text-[11px] font-extrabold ${done ? "bg-ink text-crema" : ""}`}>{done ? "✓" : mark}</span>
  );
  if (href) return <a href={href} className={cls}>{dot}{label}</a>;
  return <button onClick={onClick} className={cls}>{dot}{label}</button>;
}
