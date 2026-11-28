# SHIMI · Pedagogical Decision Engine (mini v0.6)

> De lo que ocurre en el aula a lo que debería ocurrir después.

SHIMI convierte la transcripción de una clase de lenguas en **memoria pedagógica, decisiones sustentadas y herramientas
para enseñar**: una prioridad por estudiante, apoyada en evidencia citada, y **un único plan para todo el grupo** que se
integra en la clase que el docente ya tenía prevista. **El docente decide; la IA propone.**

Hackathon EduTech 2026 · Track 1 · Demo: https://shimi-hackathon.vercel.app

## Equipo · VibeEduki
- **Byron** — parte técnica: IA, automatización e implementación.
- **Luis** — pedagogía y producto (valida el criterio pedagógico).
- **Mateo** — pitch y presentación (Show and Tell).

**Pitch:** [`docs/pitch.pdf`](docs/pitch.pdf) · **Arquitectura:** [`docs/arquitectura.png`](docs/arquitectura.png) · **Infografía:** [`docs/rieles-de-shimi.html`](docs/rieles-de-shimi.html) (cómo los documentos guían a la IA) · **Formulario n8n:** https://minishimi.app.n8n.cloud/form/shimi-prepara-mi-proxima-clase

Documentos de la entrega: [`PRIOR_WORK.md`](PRIOR_WORK.md) · [`AI_USAGE.md`](AI_USAGE.md) · [`data/README.md`](data/README.md) · [`LICENSE`](LICENSE) (MIT).

---

## El problema

Los profesores generan evidencia de aprendizaje en cada clase, pero carecen de herramientas prácticas para **recuperarla,
interpretarla y usarla** al tomar decisiones pedagógicas personalizadas, verificables y aplicables. El currículo, los
exámenes y el juicio profesional orientan la enseñanza, pero no permiten reconstruir qué hizo cada estudiante, con qué
recursos y en qué condiciones.

El problema no es que el docente no sepa enseñar: es que la evidencia queda repartida en interacciones, preguntas,
modelos, reparaciones y apoyos, y es difícil de conservar e interpretar de forma sistemática. Así, la siguiente clase
puede desconectarse de lo que realmente se observó.

**Métrica de éxito:** no cuántos reportes produce SHIMI, sino cuántas **decisiones pedagógicas útiles y sustentadas** facilita.

## Para quién

| Actor | Qué obtiene |
|---|---|
| **Profesor** (usuario principal) | Una visión rápida de cada estudiante, la razón de cada decisión (con la cita exacta que la sostiene), cómo sus propias intervenciones cambiaron lo observable y el material listo para la próxima clase, con estrategias pedagógicas para cada estudiante. |
| **Estudiante** (beneficiario) | Oportunidades de comprender, expresarse y aplicar lo aprendido con el apoyo adecuado, sin que se le reduzca a una etiqueta ni a una nota; se evidencian sus fortalezas y sus áreas de mejora. |
| **Institución** (comprador potencial) | Continuidad pedagógica entre clases y desarrollo docente basado en evidencia; adaptación del currículo a partir de la evidencia de clase: no reemplaza los temas, adapta cómo se entregan y desarrollan y qué producto o evidencia se obtiene. |

## La solución: qué hace (recorrido del docente)

1. **¿Qué pasó en tu clase?** El docente pega la transcripción (sintética en el concurso) y marca quién es docente y quién estudiante.
2. **¿Qué vas a enseñar después?** Fija tema, objetivo, contenido obligatorio y minutos disponibles. Es la base con la que SHIMI interpreta la evidencia y construye una ruta pedagógica adaptable para el profesor: no cambia el currículo, adapta *cómo* se trabaja.
3. **¿Qué sabemos de tus estudiantes?** SHIMI consulta la memoria de clases anteriores de esos mismos alumnos; si no hay, lo dice y no la inventa.
4. **Resumen para el profesor:** lo esencial de cada estudiante, su evolución comunicativa entre clases, tu intervención pedagógica (turnos literales) y la actividad lista para usar, con los 9 criterios del Teacher Brief.
5. **Detalle verificable:** perfil en 8 dimensiones (condiciones, no puntuaciones), decisión con regla M01–M10, plan por fases y **Evidence Explorer**: cada afirmación abre la sesión, el turno y la cita exacta, incluso de clases anteriores.
6. **Revisión docente:** el profesor aprueba o rechaza; «aprobado» solo se marca después de guardar y releer la versión.

## Arquitectura

![Arquitectura de SHIMI](docs/arquitectura.png)

_Fuente editable: [`docs/arquitectura.mmd`](docs/arquitectura.mmd)._

```mermaid
flowchart LR
  subgraph Navegador
    F["/nueva · formulario en 3 pasos"]
    R["/runs/:id · Resumen · Comprender · Decidir · Implementar · Trazas"]
  end
  subgraph "Next.js 16 en Vercel (servidor)"
    A["POST /api/analyze<br/>valida entrada (schema 09 + gates)<br/>idempotencia"]
    H["Memoria<br/>historial del mismo alumno e idioma"]
    O["Orquestador<br/>E → gate E → congelar → D → gate D"]
    G["Gates deterministas<br/>(puerto TS del validador del contrato)"]
    S["Store<br/>commit + readback → ready"]
    V["POST /api/runs/:id/review<br/>aprobación con readback"]
  end
  L["Proveedor LLM (interruptor)<br/>Anthropic Claude Opus 5.5 · OpenAI · OpenRouter · Codex CLI local"]
  DB[("Supabase Postgres<br/>shimi_runs JSONB · RLS sin acceso público")]
  F --> A --> H --> O
  O <--> L
  O --> G
  O --> S --> DB
  R -- "GET /api/runs/:id (poll)" --> S
  R --> V --> DB
```

### Dos fases de IA, separadas a propósito

| Fase | Entrada | Salida | Por qué separada |
|---|---|---|---|
| **E · Evidencia** | Solo la clase actual | Quién dijo qué, con qué apoyo, autoría del significado y de la forma, límites. Se **congela** antes de seguir. | La evidencia no puede contaminarse con lo que creemos saber del alumno. |
| **D · Decisión** | E congelada + memoria + próximo currículo + rulebook | Perfil de 8 dimensiones, interpretación longitudinal, una prioridad por alumno, guía docente, ruta NOW/NEXT/LATER, Teacher Brief de grupo y transiciones de Language Progress. | Es donde la memoria cambia la decisión; todo lo que afirma debe citar evidencia válida. |

### Garantías (lo que el código asegura, no el modelo)

- **Gates deterministas** sobre cada salida: citas literales del turno correcto, sin referencias cruzadas entre alumnos o
  sesiones, exactamente 8 dimensiones, currículo copiado sin cambios, suma de tiempos, un único plan, cadena de Language
  Progress sin promociones automáticas. Son el puerto en TypeScript de `contract/v0.6/11_validate_offline.py` y rechazan
  los mismos 24 defectos inducidos (`pnpm test:gates`).
- Si un gate falla, el modelo recibe los errores y puede proponer **una** versión nueva; si vuelve a fallar, el análisis
  queda en **«Requiere revisión»**, nunca en «listo».
- **`ready` y `approved_verified` solo los pone el servidor tras releer lo guardado** (hash y conteos). Un error real
  termina en `failed`: nunca se sustituye por un ejemplo.
- Los ejemplos manuales y las ejecuciones previas se muestran siempre con una banda visible.
- Las transcripciones se tratan como **datos, no instrucciones**. Las claves viven solo en el servidor.

### Automatización con n8n

`n8n/workflows/` (detalle en [`n8n/README.md`](n8n/README.md)): el docente envía la clase desde un formulario; un **filtro de privacidad** bloquea transcripciones con posibles datos personales **antes** de llegar a la IA; SHIMI analiza vía `/api/intake` (protegido con secreto) y n8n le avisa por **Gmail** cuando su próxima clase está lista (o, con honestidad, si requiere revisión). Un workflow de error alerta al equipo.

### Stack

- **Next.js 16** (App Router) + TypeScript, pnpm · desplegado en **Vercel**.
- **Orquestación del análisis en el servidor de Next.js** (plan B declarado del spec: mismos pasos, mismos gates); **n8n** automatiza alrededor: formulario, filtro de privacidad, aviso por Gmail y alertas de error.
- **LLM detrás de `LLM_PROVIDER`:** `anthropic` (Claude Opus 5.5, el que usamos en la demo), `openai`, `openrouter` o `codex` (Codex CLI local). Structured Outputs cuando el proveedor lo admite y validación completa del contrato siempre después (ADR-006).
- **Supabase Postgres** para los runs (una fila JSONB versionada por análisis, RLS activado y sin acceso para `anon`/`authenticated`); archivos locales si no hay credenciales.
- **ajv** (JSON Schema 2020-12) y **Vitest** para el contrato ejecutable.

## Estructura

```
contract/v0.6/          contrato congelado (prompts, schemas, rulebook, fixtures, validador) — solo lectura
src/contract/           schemas (ajv), gates.ts, adaptador de schema por proveedor
src/server/             orquestador, proveedores LLM, memoria, store + persistencia (Supabase / archivo)
src/app/                landing, /nueva, /runs/[id] y la API
supabase/migrations/    tablas shimi_runs / shimi_idem
demo-runs/              ejecuciones reales de referencia (solo lectura en la web)
evidence/               evidencia de cada fase (salidas de validador, runs reales)
docs/                   progress.md (estado), decisions/ (ADR), design-system.md
```

## Cómo ejecutarlo

```bash
pnpm install
cp .env.example .env.local     # completa las claves que vayas a usar (nunca se suben al repo)
pnpm dev                       # http://localhost:3000
pnpm test:gates                # 28 tests del contrato ejecutable
```

Variables principales (ver `.env.example`): `LLM_PROVIDER`, `ANTHROPIC_API_KEY` (o sesión de `ant auth login` en local),
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. Sin proveedor configurado, el análisis termina en `failed` de forma visible.

## Estado actual (honesto)

| Ejecutado y con evidencia | Especificado o pendiente |
|---|---|
| Análisis reales E→D con Codex CLI y con Claude Opus 5.5, `ready` y verificados (`evidence/F3`, `evidence/F7`) | Revisión semántica completa de Luis sobre S01–S23 |
| Sin historial (S06) y transcripción nueva con otros alumnos y otro currículo | Ajustar una prioridad y regenerar el Brief (prompt 02b) |
| Aprobar y recargar con readback; conflicto de versión → 409 (S16) | Mover la orquestación E→D completa a n8n |
| Análisis en vivo en Vercel (Claude Opus 5.5 + Supabase) y n8n activo (formulario → privacidad → SHIMI → Gmail) | |
| Persistencia en Supabase con readback | |

Latencia actual del caso A/B: unos 3–5 minutos según el proveedor, casi todo en la fase D (unos 22 000 tokens de salida).
Detalle y comparación en `docs/progress.md`.

## Datos y privacidad

- **Solo datos sintéticos** en el concurso. Los fixtures del contrato y las memorias de ejemplo están redactados a mano y etiquetados (`seed_fixture`, `authored_synthetic_not_executed`); nunca se presentan como ejecuciones de IA.
- SHIMI no diagnostica, no puntúa, no infiere emociones ni identidad, y no promete aprendizaje: muestra condiciones, evidencia y límites.

## Uso de IA y trabajo previo

- El diseño pedagógico, el contrato v0.6 y los fixtures sintéticos son trabajo del equipo (`shimimini/`, `contract/v0.6/`).
- El código de esta aplicación se escribió durante el hackathon con ayuda de Claude Code; las decisiones de diseño y los
  cambios pedagógicos están registrados como ADR en `docs/decisions/`.
- En ejecución, SHIMI usa un modelo de lenguaje (por defecto Claude Opus 5.5) para proponer la evidencia y la decisión;
  el código valida cada salida y el docente aprueba.
