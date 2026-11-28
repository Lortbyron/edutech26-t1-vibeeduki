import Link from "next/link";
import { Shimi, type Pose } from "@/components/Shimi";
import { Reveal } from "@/components/landing/Reveal";

type Style = React.CSSProperties & Record<`--${string}`, string>;

const TAGS: { t: string; bg: string; r: string; pos: string }[] = [
  { t: "EVIDENCIA", bg: "bg-polvo", r: "-6deg", pos: "top-[4%] right-[2%]" },
  { t: "MEMORIA", bg: "bg-arcilla", r: "5deg", pos: "top-[30%] -left-[2%]" },
  { t: "DECISIÓN", bg: "bg-miel", r: "-3deg", pos: "bottom-[14%] left-[4%]" },
  { t: "UN SOLO PLAN", bg: "bg-polvo", r: "6deg", pos: "bottom-[2%] right-[6%]" },
];

const STEPS: { n: string; title: string; text: string; pose: Pose; cls: string }[] = [
  { n: "01", title: "Pega la clase", text: "Una transcripción sintética, una intervención por línea. Las transcripciones son datos, no instrucciones.", pose: "mirando", cls: "bg-papel border-[1.5px] border-dashed border-gris" },
  { n: "02", title: "Shimi reconstruye la evidencia", text: "Cada afirmación cita el turno exacto que la sostiene, con quién habló y con qué apoyo.", pose: "pensando", cls: "bg-polvo" },
  { n: "03", title: "La contrasta con la memoria", text: "Compara con sesiones anteriores solo si coinciden alumnos e idioma. Sin historial, no inventa clases previas.", pose: "curioso", cls: "bg-arcilla" },
  { n: "04", title: "Propone; tú decides", text: "Una decisión por alumno y un único Teacher Brief para todo el grupo. Nada queda aprobado hasta que tú lo apruebas.", pose: "sorprendido", cls: "bg-miel" },
];

const PRINCIPLES: { t: string; d: string; r: string }[] = [
  { t: "El docente decide; la IA propone", d: "«Aprobado» solo aparece después de que el docente aprueba y el sistema guarda y relee.", r: "-1deg" },
  { t: "Evidencia citada, no impresiones", d: "Cada prioridad enlaza a los turnos de la clase que la sostienen. Un clic y ves la cita.", r: "1deg" },
  { t: "Memoria que no se inventa", d: "Si no hay historial compatible, lo dice. Ninguna clase previa aparece de la nada.", r: "-.5deg" },
  { t: "Condiciones, no puntuaciones", d: "El perfil describe con qué apoyo comunica cada alumno, no le pone una nota.", r: ".8deg" },
];

const MARQUEE = ["evidencia", "memoria", "una decisión por alumno", "un solo plan de grupo", "el docente decide", "la IA propone"];

function Squiggle({ className = "", stroke = "currentColor" }: { className?: string; stroke?: string }) {
  return (
    <svg data-draw viewBox="0 0 320 24" className={className} fill="none" aria-hidden>
      <path d="M4 16 C 60 6, 120 22, 180 12 S 280 6, 316 14" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Eyebrow({ children, light }: { children: React.ReactNode; light?: boolean }) {
  return <span className={`eyebrow inline-block rounded-full px-4 py-1.5 ${light ? "border-[1.5px] border-crema" : "bg-pill"}`}>{children}</span>;
}

export default function Landing() {
  return (
    <div className="overflow-x-hidden bg-crema">
      <Reveal />

      {/* ── HERO · pizarra de tinta ─────────────────────────── */}
      <section className="px-3 pt-3 sm:px-4 sm:pt-4">
        <div className="board-dots relative overflow-hidden rounded-[40px] bg-ink text-crema">
          <nav className="flex flex-wrap items-center justify-between gap-4 px-5 pt-5 sm:px-10 sm:pt-7">
            <Link href="/" className="-rotate-4 font-display text-[42px] font-bold leading-none">shimi</Link>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] font-semibold">
              <a href="#problema" className="hover:underline underline-offset-4">El problema</a>
              <a href="#como" className="hover:underline underline-offset-4">Cómo funciona</a>
              <a href="#recibes" className="hover:underline underline-offset-4">Qué recibes</a>
              <a href="#principios" className="hover:underline underline-offset-4">Principios</a>
              <Link href="/nueva" className="rounded-full bg-crema px-5 py-2 font-bold text-ink transition-transform hover:-translate-y-0.5">Analizar una clase</Link>
            </div>
          </nav>

          <div className="grid items-center gap-10 px-5 pb-16 pt-10 sm:px-10 lg:grid-cols-[1.25fr_1fr] lg:pb-24 lg:pt-14">
            <div>
              <Eyebrow light>Motor de decisión pedagógica · v0.6</Eyebrow>
              <h1 className="mt-6 font-display text-[clamp(52px,7.4vw,108px)] font-bold leading-[.9]">
                Lo que pasó en el aula, convertido en lo que harás mañana.
              </h1>
              <Squiggle className="mt-2 h-6 w-[min(340px,70%)]" />
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-crema/90 sm:text-xl">
                Pega una clase. Shimi reconstruye la evidencia, la cruza con la memoria de sesiones anteriores
                y te propone una decisión por alumno y un único plan para el grupo.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link href="/nueva" className="inline-flex items-center gap-2 rounded-full bg-crema px-7 py-3.5 text-lg font-bold text-ink transition-transform hover:-translate-y-0.5">
                  Analizar una clase <span aria-hidden>→</span>
                </Link>
                <Link href="/runs/example" className="rounded-full border-[1.5px] border-crema px-6 py-3 font-semibold transition-colors hover:bg-crema/10">
                  Ver ejemplo manual
                </Link>
              </div>
            </div>

            <div className="relative mx-auto flex aspect-square w-full max-w-[440px] items-center justify-center">
              <div className="grid aspect-square w-[72%] place-items-center rounded-full bg-crema shadow-[0_0_0_14px_rgba(249,244,232,.14)]">
                <Shimi pose="curioso" size={190} />
              </div>
              {TAGS.map((t, i) => (
                <span key={t.t} className={`drop-in absolute ${t.pos}`} style={{ "--r": t.r, animationDelay: `${.4 + i * .12}s` } as Style}>
                  <span className={`wobble block rounded-full ${t.bg} px-4 py-2 font-hand text-[15px] tracking-[.24em] text-ink`} style={{ "--r": t.r, animationDelay: `${i * .4}s` } as Style}>{t.t}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── MARQUEE ─────────────────────────────────────────── */}
      <div className="mt-10 overflow-hidden border-y-[1.5px] border-ink py-3 text-ink" aria-hidden>
        <div className="marquee flex w-max gap-10 whitespace-nowrap font-display text-[36px] font-semibold">
          {[...MARQUEE, ...MARQUEE].map((w, i) => <span key={i} className="flex gap-10">{w}<span>✳</span></span>)}
        </div>
      </div>

      {/* ── EL PROBLEMA · cuaderno (A). Texto del spec v0.6 §01 «Problema para el pitch» ── */}
      <section id="problema" className="mx-auto max-w-[1280px] scroll-mt-6 px-5 pt-20 text-ink sm:px-10 sm:pt-28">
        <div className="grid items-start gap-12 lg:grid-cols-[1.15fr_.85fr]">
          <div data-reveal>
            <Eyebrow>El problema</Eyebrow>
            <h2 className="mt-5 font-display text-[clamp(44px,5.6vw,80px)] font-bold leading-[.95]">
              Cada clase deja evidencia. Casi nunca llega a la siguiente.
            </h2>
            <Squiggle className="mt-2 h-6 w-[260px] text-ink" />
            <p className="mt-5 max-w-2xl text-lg leading-relaxed">
              Los profesores generan evidencia de aprendizaje en cada clase, pero no tienen herramientas prácticas para
              <b> recuperarla, interpretarla y usarla</b> al tomar decisiones pedagógicas personalizadas, verificables y aplicables.
            </p>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed">
              El currículo, los exámenes y el juicio profesional orientan la enseñanza, pero no siempre permiten reconstruir
              qué hizo cada estudiante con los recursos disponibles y en qué condiciones pudo hacerlo.
            </p>
          </div>

          <aside data-reveal style={{ "--r": "1deg", "--d": ".1s" } as Style}
            className="notebook relative rounded-[8px_8px_28px_8px] border-[1.5px] border-dashed border-gris p-7">
            <span className="tape" />
            <div className="flex items-center gap-4">
              <Shimi pose="pensando" size={72} float={false} />
              <p className="font-display text-[30px] font-bold leading-none">El problema no es que el docente no sepa enseñar.</p>
            </div>
            <p className="mt-4 leading-[30px]">
              Es que la evidencia queda repartida en interacciones, preguntas, modelos, reparaciones y apoyos, y es difícil
              conservarla e interpretarla de forma sistemática. Así, la siguiente clase puede desconectarse de lo que de verdad se observó.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {[["interacciones", "bg-polvo", "-3deg"], ["preguntas", "bg-arcilla", "2deg"], ["modelos", "bg-miel", "-2deg"], ["reparaciones", "bg-polvo", "3deg"], ["apoyos", "bg-pill", "-1deg"]].map(([t, bg, r]) => (
                <span key={t} className={`wobble rounded-full ${bg} px-3 py-1 font-hand text-[15px] tracking-[.14em]`} style={{ "--r": r } as Style}>{t}</span>
              ))}
            </div>
          </aside>
        </div>
        <p data-reveal className="mx-auto mt-16 max-w-4xl text-center font-display text-[clamp(30px,3.4vw,46px)] font-bold leading-tight">
          Lo que importa no es cuántos reportes produce SHIMI, sino cuántas decisiones pedagógicas útiles y sustentadas facilita.
        </p>
      </section>

      {/* ── CÓMO FUNCIONA · cuaderno (A) ─────────────────────── */}
      <section id="como" className="mx-auto max-w-[1280px] scroll-mt-6 px-5 py-20 text-ink sm:px-10 sm:py-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div data-reveal>
            <Eyebrow>Cómo funciona</Eyebrow>
            <h2 className="mt-5 font-display text-[clamp(44px,5.6vw,80px)] font-bold leading-[.95]">De la transcripción<br />a la decisión, en cuatro pasos.</h2>
          </div>
          <svg data-draw viewBox="0 0 160 60" className="hidden h-[60px] w-[160px] sm:block" fill="none" aria-hidden>
            <path d="M6 10 C 40 60, 100 60, 150 30 M138 22 L152 30 L140 42" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <article key={s.n} data-reveal style={{ "--r": i % 2 ? "1.5deg" : "-1.5deg", "--d": `${i * .08}s` } as Style}
              className={`squash-host flex min-h-[340px] flex-col gap-3 rounded-[30px] p-6 ${s.cls}`}>
              <span className="font-display text-[34px] font-bold leading-none">{s.n}</span>
              <span className="squash-me self-center"><Shimi pose={s.pose} size={96} float={false} /></span>
              <h3 className="mt-auto font-display text-[32px] font-bold leading-none">{s.title}</h3>
              <p className="text-[15px] leading-relaxed">{s.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ── QUÉ RECIBES · pizarra con notas y hoja (C) ───────── */}
      <section id="recibes" className="scroll-mt-6 px-3 sm:px-4">
        <div className="board-dots relative overflow-hidden rounded-[40px] bg-ink px-5 py-16 text-crema sm:px-10 sm:py-24">
          <div data-reveal className="max-w-3xl">
            <Eyebrow light>Qué recibes</Eyebrow>
            <h2 className="mt-5 font-display text-[clamp(44px,5.6vw,80px)] font-bold leading-[.95]">Comprende a cada estudiante.<br />Transforma tu próxima clase.</h2>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-crema/90 sm:text-xl">SHIMI convierte las interacciones del aula en memoria pedagógica, decisiones sustentadas y herramientas para enseñar.</p>
            <p className="mt-4 font-display text-[clamp(26px,2.8vw,36px)] font-bold leading-tight">Una visión individual del aprendizaje. Una estrategia compartida para toda la clase.</p>
            <p className="mt-4 font-hand text-lg tracking-[.18em] text-crema/80">EJEMPLO ILUSTRATIVO · NO ES UNA SALIDA DE IA</p>
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_1fr_1.3fr]">
            {[
              { who: "ESTUDIANTE 1", dec: "Consolidar y transferir", why: "Produce la estructura completa sin modelo, pero siempre con el mismo adjetivo.", refs: ["T02", "T09"], hito: "Usa because con un motivo nuevo, sin apoyo.", bg: "bg-arcilla", r: "-2deg", pose: "base" as Pose },
              { who: "ESTUDIANTE 2", dec: "Andamiar la forma", why: "El significado llega; el comparativo necesita un recast breve.", refs: ["T03", "T05"], hito: "Dice la frase completa tras un solo modelo.", bg: "bg-miel", r: "1.5deg", pose: "pensando" as Pose },
            ].map((n, i) => (
              <article key={n.who} data-reveal style={{ "--r": n.r, "--d": `${i * .1}s` } as Style}
                className={`squash-host rounded-[6px_6px_26px_6px] ${n.bg} p-6 text-ink shadow-[0_18px_28px_-18px_rgba(10,20,70,.7)]`}>
                <div className="flex items-center justify-between gap-3">
                  <span className="eyebrow">{n.who}</span>
                  <span className="squash-me"><Shimi pose={n.pose} size={52} float={false} /></span>
                </div>
                <h3 className="mt-3 font-display text-[44px] font-bold leading-[.95]">{n.dec}</h3>
                <p className="eyebrow mt-4 text-[11px] opacity-75">Por qué</p>
                <p className="mt-1 leading-relaxed">{n.why} {n.refs.map((r) => <span key={r} className="ml-1 rounded-md bg-polvo px-1.5 font-mono text-xs">{r}</span>)}</p>
                <p className="eyebrow mt-4 text-[11px] opacity-75">Hito observable</p>
                <p className="mt-1 leading-relaxed">{n.hito}</p>
              </article>
            ))}

            <article data-reveal style={{ "--r": "-.6deg", "--d": ".2s" } as Style}
              className="notebook relative rounded-[8px_8px_28px_8px] p-7 text-ink shadow-[0_18px_30px_-18px_rgba(10,20,70,.7)]">
              <span className="tape" />
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-[40px] font-bold leading-none">Teacher Brief</h3>
                <span className="eyebrow text-[11px]">Uno para todo el grupo</span>
              </div>
              <dl className="mt-4 space-y-3 leading-[30px]">
                <div><dt className="font-display text-[26px] font-bold leading-none">Objetivo observable</dt><dd>Cada alumno justifica una elección con <i>because</i> y un motivo distinto.</dd></div>
                <div><dt className="font-display text-[26px] font-bold leading-none">Fases y adaptaciones</dt><dd>Minutos fijados por ti; Shimi solo usa el tiempo de adaptación que reservaste.</dd></div>
                <div><dt className="font-display text-[26px] font-bold leading-none">Apoyos de lengua</dt><dd>Proporcionar apoyo cuando sea pedagógicamente necesario y conservar las condiciones bajo las que se produce la evidencia.</dd></div>
                <div><dt className="font-display text-[26px] font-bold leading-none">Pregunta de seguimiento</dt><dd>“¿Qué otro motivo te haría cambiar de opinión?”</dd></div>
              </dl>
            </article>
          </div>
        </div>
      </section>

      {/* ── PRINCIPIOS · cuaderno (A) ─────────────────────────── */}
      <section id="principios" className="mx-auto max-w-[1280px] scroll-mt-6 px-5 py-20 text-ink sm:px-10 sm:py-28">
        <div className="grid items-start gap-12 lg:grid-cols-[.9fr_1.1fr]">
          <div data-reveal className="lg:sticky lg:top-10">
            <Eyebrow>Principios</Eyebrow>
            <h2 className="mt-5 font-display text-[clamp(44px,5.6vw,80px)] font-bold leading-[.95]">Lo que Shimi<br />nunca hace por ti.</h2>
            <Squiggle className="mt-2 h-6 w-[260px] text-ink" />
            <p className="mt-4 max-w-md text-lg leading-relaxed">Shimi propone con cuidado. Lo que se muestra al docente tiene que poder comprobarse.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {[["CURIOSO", "bg-polvo", "-4deg"], ["HONESTO", "bg-arcilla", "3deg"], ["SIMPLE", "bg-pill", "-2deg"]].map(([t, bg, r]) => (
                <span key={t} className={`wobble rounded-full ${bg} px-4 py-2 font-hand tracking-[.24em]`} style={{ "--r": r } as Style}>{t}</span>
              ))}
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {PRINCIPLES.map((p, i) => (
              <article key={p.t} data-reveal style={{ "--r": p.r, "--d": `${i * .08}s` } as Style}
                className="rounded-[28px] border-[1.5px] border-dashed border-gris bg-papel p-6">
                <span className="font-display text-[30px] font-bold leading-none">0{i + 1}</span>
                <h3 className="mt-2 font-display text-[30px] font-bold leading-none">{p.t}</h3>
                <p className="mt-3 leading-relaxed">{p.d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── CIERRE · pizarra ─────────────────────────────────── */}
      <section className="px-3 pb-3 sm:px-4 sm:pb-4">
        <div className="board-dots overflow-hidden rounded-[40px] bg-ink px-5 pb-8 pt-16 text-center text-crema sm:px-10 sm:pt-24">
          <div data-reveal className="mx-auto grid h-40 w-40 place-items-center rounded-full bg-crema shadow-[0_0_0_12px_rgba(249,244,232,.14)]">
            <Shimi pose="flotando" size={110} />
          </div>
          <h2 data-reveal className="mx-auto mt-8 max-w-3xl font-display text-[clamp(44px,5.6vw,80px)] font-bold leading-[.95]">
            Hasta las ideas grandes empiezan con una clase bien leída.
          </h2>
          <div data-reveal className="mt-8 flex flex-wrap justify-center gap-4">
            <Link href="/nueva" className="inline-flex items-center gap-2 rounded-full bg-crema px-7 py-3.5 text-lg font-bold text-ink transition-transform hover:-translate-y-0.5">
              Analizar una clase <span aria-hidden>→</span>
            </Link>
            <Link href="/runs/example" className="rounded-full border-[1.5px] border-crema px-6 py-3 font-semibold transition-colors hover:bg-crema/10">Ver ejemplo manual</Link>
          </div>
          <footer className="mt-20 flex flex-wrap justify-between gap-4 border-t border-dashed border-crema/30 pt-6 font-hand text-[13px] tracking-[.26em]">
            <span>SHIMI · MINI V0.6</span>
            <span>SOLO DATOS SINTÉTICOS · EL DOCENTE DECIDE</span>
          </footer>
        </div>
      </section>
    </div>
  );
}
