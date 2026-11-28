# SHIMI · Spec de construcción con Claude Code

**Versión:** 1.0 · 28 nov 2026 · Contrato vigente: SHIMI v0.6 (`implementacion/12_integration_contract.md`)
**Para:** Lord Byron (IA/implementación). Luis valida pedagogía en los puntos marcados con 👩‍🏫.
**Kit de arranque:** carpeta `starter/` junto a este archivo (CLAUDE.md, docs, `.claude/` con skills, subagentes, hooks y permisos). Se copia a la raíz del repo en la Fase 0.

---

## 0. Cómo leer este documento

Cada fase trae cinco piezas, siguiendo la idea del curso de cerrar un **acuerdo** (alcance, resultado, límites y prueba) antes de que el agente empiece, en lugar de una especificación línea a línea:

1. **Objetivo**: qué existe al terminar.
2. **Acuerdo**: alcance, límites y prueba de aceptación.
3. **Prompt para Claude Code**: listo para pegar en una sesión nueva.
4. **Evidencia**: lo que tiene que quedar guardado como prueba (no lo que el agente *dice* que hizo).
5. **Recorte**: qué sacrificar si falta tiempo.

Regla de oro de todo el plan: **una fase = una sesión corta de Claude Code** (`/clear` entre fases). El contexto que tiene que sobrevivir vive en archivos (CLAUDE.md, docs/, ADRs, `docs/progress.md`), no en el hilo.

---

## 1. Principios del curso megadev aplicados a SHIMI

| Principio del curso (episodio) | Qué significa aquí |
|---|---|
| El contexto existe ≠ el contexto se usa (S01E02). Hilos cortos, AGENTS.md breve. | `CLAUDE.md` de ~50 líneas que **apunta** a docs; nada de pegar el rulebook ahí. Una sesión por fase. |
| Skills cortas, de responsabilidad única, que apuntan a recursos dinámicos (S01E02, S01E05). | 3 skills: `shimi-contract` (router al contrato), `n8n-workflow`, `demo-gate`. Cada una < 40 líneas y enlaza archivos, no los copia. |
| Skill = mismo hilo; subagente = hilo aparte para aislar contexto (S01E02). | 2 subagentes de solo lectura: `contract-auditor` (revisa diffs contra invariantes v0.6) y `pedagogy-reviewer` (lee una salida real y la contrasta con S01–S23). |
| Principios + razón, no reglas sueltas (S03E02). | `docs/vision.md` y `docs/styleguide.md` escritos como principios con su porqué ("no inventar resultados *porque* el docente decide sobre esa evidencia"). |
| Lo que se puede verificar de forma determinista, se verifica con código (S03E02, S03E04). | Gates E/D/LP/review portados a TypeScript con paridad contra `11_validate_offline.py`. Hooks que corren los tests al editar el contrato. |
| Guardrails como primitivas, no como instrucciones (S02E05). | La transición a `ready` y a `approved_verified` solo la puede hacer una función SQL que exige readback registrado. El modelo y n8n no pueden "declarar" listo. |
| El código hace solo lo que el texto no hace de forma fiable (S01E04). | n8n orquesta; Postgres garantiza atomicidad e idempotencia; el LLM solo propone E y D. |
| Observabilidad = poder volver al estado exacto (S02E05). | `analysis_runs` + `run_events` guardan prompt_version, modelo, schema, hashes, latencia, tokens y error de cada paso. |
| Evals pequeñas, deterministas primero, pass^k (S02E05). | 8–10 casos derivados de S01–S23, graders deterministas (schema + gates) y revisión humana de Luis para lo semántico; k=3 en el caso A/B de referencia. |
| Laboratorio para que el agente vea su trabajo (S03E03/S03E04). | Ruta `/lab` + script Playwright: carga variantes de fixture, dispara runs, guarda capturas y JSON en `evidence/`. |
| Evidencia capturada, no generada (S03E04). | Cada fase deja artefactos en `evidence/<fase>/` (salida de tests, filas leídas de Supabase, ejecución n8n). |
| Acciones irreversibles con aprobación humana (S02E01, S01E05). | Activar workflow n8n, `supabase db push` remoto y deploy a producción pasan por `ask` en permisos. |
| Portabilidad: separar qué define al agente de dónde corre (S04E02). | Los workflows n8n viven como JSON versionado en el repo; los prompts y schemas se cargan desde `contract/v0.6/`, no se copian a mano dentro de nodos. |
| Simplificar antes que añadir (S01E05). | Una sola app Next.js (sin monorepo), sin colas ni frameworks extra. Explore queda fuera salvo que el núcleo funcione. |
| Prompt injection sigue abierto (S01E05). | Las transcripciones entran como datos delimitados; ninguna salida del modelo dispara acciones externas; claves solo en servidor y credenciales n8n. |

---

## 2. Arquitectura objetivo (resumen)

```
Next.js (Vercel)                       n8n Cloud                         Supabase
POST /api/analyze ──(crea run queued)──► WF01 Webhook (Header Auth) ───► rpc transition_run
                                         │ IA E (Responses API strict)
                                         │ POST /api/internal/gate/e ◄── gates TS (fuente única)
                                         │ rpc get_history_snapshot ──────► historia verificada / seed
                                         │ IA D (Responses API strict)
                                         │ POST /api/internal/gate/d
                                         │ rpc commit_analysis (1 transacción)
                                         │ rpc verify_and_mark_ready (readback + hash)
GET /api/runs/:id  ◄──────────── poll ── estado: queued→running→ready|needs_review|failed
POST /api/runs/:id/review ─► WF03 (02b render brief) ─► rpc commit_review → approved_verified
                                         WF02 Error Trigger ──────────► rpc mark_failed
```

**Decisiones clave (van como ADR en `docs/decisions/`):**

- **ADR-001 · Gates en Next.js, llamados desde n8n.** El Code node de n8n Cloud no puede importar `ajv` ni compartir código con la app. Tener los gates una sola vez en TypeScript evita dos implementaciones que divergen. n8n llama `/api/internal/gate/{e|d|brief}` con un secreto de servidor.
- **ADR-002 · Escritura y readback como funciones Postgres.** `commit_analysis` y `commit_review` son `plpgsql` transaccionales con idempotency key y `base_version`. `verify_and_mark_ready` relee counts, IDs y hash y es lo único que puede poner `ready`. Así el contrato R14 se cumple aunque n8n reintente.
- **ADR-003 · Contrato congelado.** `contract/v0.6/` es copia literal del paquete `implementacion/`. No se edita; un hook lo bloquea. Las adaptaciones al proveedor (Structured Outputs strict) se generan en `src/contract/provider/` y su diferencia se registra.
- **ADR-004 · Dos llamadas E y D.** Si la latencia obliga a una sola, se declara en UI y en `run_events` que no hubo congelamiento independiente (contrato §17).

---

## 3. Estructura del repo

```
shimi/
├─ CLAUDE.md                     ← mapa corto (starter/)
├─ docs/
│  ├─ vision.md                  ← principios de producto con su porqué
│  ├─ styleguide.md              ← convenciones de código
│  ├─ progress.md                ← tablero: fase, estado, evidencia, bloqueos
│  └─ decisions/ADR-00X-*.md
├─ contract/v0.6/                ← copia literal de implementacion/ (solo lectura)
├─ src/
│  ├─ contract/                  ← ajv 2020-12, tipos TS generados, gates, provider-schema
│  ├─ app/api/analyze, runs/[id], runs/[id]/review, internal/gate/[kind]
│  ├─ app/(teacher)/comprender | decidir | implementar
│  └─ app/lab/                   ← laboratorio de variantes y evidencia
├─ supabase/migrations/ · supabase/seed/
├─ n8n/workflows/WF01_analyze.json · WF02_error.json · WF03_render_brief.json
├─ scripts/n8n.mjs (pull|push|activate|run) · scripts/parity.mjs · scripts/eval.mjs
├─ evals/cases/ · evals/runs/
├─ evidence/<fase>/
└─ .claude/ (settings.json, hooks/, skills/, agents/)
```

---

## 4. Fases

Tiempos pensados para el día final del hackathon (~11 h de trabajo). La sección 6 da la ruta mínima si quedan 6 h.

| Fase | Tema | Tiempo | Puede ir en paralelo con |
|---|---|---|---|
| F0 | Arnés Claude Code y contrato congelado | 40 min | — |
| F1 | Contrato ejecutable: schemas, tipos y gates con paridad | 1 h 30 | F2 |
| F2 | Supabase: tablas, RPC transaccionales, seed etiquetado | 1 h | F1 |
| F3 | Adaptador Responses API + prueba E/D aislada | 1 h 15 | — |
| **F4** | **Integración n8n (WF01, WF02, WF03)** | **2 h** | F5 |
| F5 | UI docente: Comprender · Decidir · Implementar | 2 h | F4 |
| F6 | Revisión docente, regeneración del Brief, approved_verified | 1 h 15 | — |
| F7 | Evals, demo gate y evidencia | 1 h | — |
| F8 | Endurecer demo y guion | 30 min | — |

Para paralelizar F1/F2 y F4/F5 usa dos sesiones de Claude Code en **git worktrees** separados (`git worktree add ../shimi-ui feat/ui`). Cada sesión lee `docs/progress.md` y escribe solo su fila.

---

### F0 · Arnés Claude Code y contrato congelado (40 min)

**Objetivo.** Repo Next.js+TS creado, contrato v0.6 copiado tal cual, kit `.claude/` instalado y validador offline corriendo como línea base.

**Acuerdo.**
- Alcance: scaffold, copiar `starter/` y `implementacion/` → `contract/v0.6/`, `.env.example`, `docs/progress.md`.
- Límites: no escribir lógica de negocio; no tocar `contract/v0.6/`.
- Prueba: `python contract/v0.6/11_validate_offline.py` pasa y su salida queda en `evidence/F0/`.

**Prompt.**
```
Lee CLAUDE.md y docs/vision.md. Crea una app Next.js 15 + TypeScript (App Router, pnpm, src/).
Copia el paquete de contrato a contract/v0.6/ sin modificar ningún byte y genera
contract/v0.6/SHA256SUMS. Instala jsonschema en un venv local y ejecuta
contract/v0.6/11_validate_offline.py; guarda la salida completa en evidence/F0/validate_offline.txt.
Crea .env.example con las variables de docs/runbook (sin valores). Crea docs/progress.md con
la tabla de fases F0–F8. Antes de terminar, enséñame qué hooks y permisos están activos (/hooks, /permissions).
```

**Evidencia.** `evidence/F0/validate_offline.txt`, `SHA256SUMS`, captura de `/hooks`.

**Prácticas Claude Code de esta fase.**
- Pídele a Claude que te explique cómo ve la sesión ("¿qué cargaste al iniciar?") para confirmar que CLAUDE.md, skills y agentes se detectan (S01E02).
- Modo plan (`shift+tab`) para el scaffold; aceptar ediciones automáticas solo después.

**Recorte.** Ninguno; sin esta fase las demás pierden la red de seguridad.

---

### F1 · Contrato ejecutable: schemas, tipos y gates (1 h 30)

**Objetivo.** `src/contract/` valida input, E, D, review y LP con ajv (draft 2020-12), genera tipos TS desde los schemas y porta **todos** los checks de `11_validate_offline.py`, incluyendo los 24 defectos inducidos.

**Acuerdo.**
- Alcance: `validateInput/validateE/validateD/validateReview/validateLP`, `gateE(input,E)`, `gateD(input,E,D,history)`, `gateLPMerge`, `gateBrief`. Cada gate devuelve `{ok, errors:[{code, path, message}], needs_review:[...]}` y nunca lanza.
- Límites: no "arreglar" salidas del modelo; un gate solo dice pasa / no pasa / revisar. No hardcodear IDs A/B.
- Prueba: `pnpm test:gates` pasa; `scripts/parity.mjs` corre Python y TS sobre el fixture y sobre cada defecto inducido y ambos coinciden en aceptar/rechazar.

**Prompt.**
```
Usa la skill shimi-contract. Porta contract/v0.6/11_validate_offline.py a src/contract/gates.ts
con Vitest. Primero lista cada check del script (req(...)) en una tabla en
docs/decisions/ADR-005-gate-parity.md; luego impleméntalos uno a uno.
Recrea los 24 defectos inducidos de §19 del spec como tests que deben fallar con el código
de error correcto. Escribe scripts/parity.mjs que ejecute el validador Python y el TS sobre
los mismos 25 casos y falle si discrepan. No edites contract/v0.6/.
Cuando termines, lanza el subagente contract-auditor sobre el diff.
```

**Evidencia.** `evidence/F1/parity.txt` (25/25 coinciden), salida de Vitest, informe del `contract-auditor`.

**Recorte.** Si falta tiempo, prioriza los checks de referencias de evidencia (cita literal, speaker, cross-student), currículo exacto, plan único y suma de tiempos. LP merge puede quedarse con los checks del script Python ejecutados en servidor como paso intermedio, marcado en `progress.md`.

---

### F2 · Supabase: persistencia, RPC y seed etiquetado (1 h)

**Objetivo.** Migraciones con las tablas de §17 y funciones transaccionales; las dos sesiones históricas del fixture sembradas con `provenance='seed_fixture'`.

**Tablas.** `sessions`, `analysis_runs`, `run_events`, `class_memory`, `language_progress`, `language_progress_events`, `decision_versions`, `group_brief_versions`. Restricciones únicas: `(student_id,target_language,construct_key)`, `(item_id,session_id)`, `transition_id`, `analysis_runs.idempotency_key`.

**Funciones (todas `security definer`, llamadas solo con service role desde servidor/n8n):**

| RPC | Hace | Garantía |
|---|---|---|
| `create_run(input, idem_key)` | inserta `queued` o devuelve el run existente | idempotencia |
| `transition_run(run_id, from, to, expected_version)` | cambio de estado optimista | sin carreras |
| `get_history_snapshot(student_ids, lang, before_order)` | sesiones, E, decisiones efectivas, LP + eventos, notas | solo `< session_order`, mismo alumno/idioma |
| `commit_analysis(run_id, E, D, hashes, history_ids, meta)` | fuente, E, class_memory, D propuesto, eventos LP append-only | una transacción; retry idéntico = no-op; distinto = `needs_review` |
| `verify_and_mark_ready(run_id, expected)` | relee counts/IDs/hash; solo si coincide pone `ready` | única vía a `ready` |
| `commit_review(run_id, base_version, review, brief)` | versiona decisiones + brief juntas | `approved_verified` solo tras readback interno |
| `mark_failed(run_id, code, detail)` | registra fallo | nunca borra |

**Prompt.**
```
Lee contract/v0.6/12_integration_contract.md (secciones Persistencia y Language Progress) y
la sección 17 del spec principal. Escribe migraciones Supabase con las tablas y RPC de la tabla
de F2 de docs/spec. Añade RLS que niegue todo a anon/authenticated (acceso solo por service role
en servidor). Escribe supabase/seed/ a partir de 05b_history_fixture.json con provenance
'seed_fixture' y sin marcarlo como ejecución de IA. Prueba en local (supabase start):
retry con el mismo payload no duplica; base_version distinta da conflicto; verify_and_mark_ready
falla si cambias un valor. Guarda las consultas y resultados en evidence/F2/.
No ejecutes nada contra el proyecto remoto.
```

**Evidencia.** `evidence/F2/idempotency.sql.txt`, `readback_tamper.txt`, snapshot LP comparado con `15_expected_memory_NOT_EXECUTED.json`.

**Recorte.** Si las tablas normalizadas tardan, usa la alternativa permitida por el contrato: una fila JSONB agregada por revisión, manteniendo versionado y un único owner de eventos LP.

---

### F3 · Adaptador Responses API y prueba E/D aislada (1 h 15)

**Objetivo.** Saber, antes de tocar n8n, si los schemas E y D funcionan con Structured Outputs strict en el modelo elegido y cuánto tarda D.

**Acuerdo.**
- Alcance: `src/contract/provider/toStrict.ts` (convierte el schema 2020-12 a la variante aceptada por strict: `additionalProperties:false`, todos los campos en `required` con `null` para opcionales, quitar keywords no soportadas), `scripts/llm-smoke.mjs` que llama E y luego D con el fixture.
- Límites: el schema completo se sigue validando **después** de parsear; cada diferencia se registra en `docs/decisions/ADR-006-provider-schema.md`. `store:false` si el modelo lo permite. Modelo por variable de entorno.
- Prueba: E y D reales pasan schema completo + gates; latencia y tokens guardados.

**Prompt.**
```
Lee contract/v0.6/01_prompt_extraction.txt, 02_prompt_decision.txt, 00_rulebook.md y los schemas
03 y 04. Implementa toStrict() y un smoke script que: (1) llama Responses API con text.format
json_schema strict para E usando SOLO current (sin historia) y el subconjunto de reglas R01–R04/R15;
(2) valida con gateE; (3) llama D con E congelada + turnos actuales + next_curriculum + historia
del seed + rulebook completo; (4) valida con gateD. Guarda request (sin claves), respuesta cruda,
resultado de gates, latencia y tokens en evidence/F3/<timestamp>/. Si el proveedor rechaza el
schema, no lo simplifiques en silencio: documenta cada cambio en ADR-006 y dime cuáles afectan a gates.
```

**Evidencia.** `evidence/F3/*/` con ambas respuestas crudas y gates. 👩‍🏫 Luis lee la salida D contra S01–S05 (puede usar el subagente `pedagogy-reviewer` como primera pasada).

**Recorte.** Si D tarda más de ~90 s, reduce el contexto (rulebook de D sin capítulos de pitch) antes de fusionar llamadas. Fusionar E+D es el último recurso y se declara.

---

### F4 · Integración con n8n (2 h)

Esta es la fase que conecta todo. El principio que la guía: **n8n orquesta, no decide**. No contiene reglas pedagógicas, ni validaciones duplicadas, ni lógica de estados propia; todo eso vive en los gates TS y en las RPC.

#### 4.1 Cómo trabaja Claude Code con n8n

- Los workflows son **archivos JSON en `n8n/workflows/`**, versionados en git. La fuente de verdad es el repo, no el editor web.
- `scripts/n8n.mjs` usa la API pública de n8n (`X-N8N-API-KEY`, `/api/v1/workflows`) para `pull` (exportar del editor al repo), `push` (subir del repo al editor) y `activate`. Si tu plan de n8n Cloud no expone la API, el flujo es manual: Import from file / Download, y Claude edita el JSON igual.
- La skill `n8n-workflow` explica a Claude esas reglas: nunca poner secretos en el JSON (solo referencias a credenciales por nombre), nunca usar `webhook-test` en la app, y `activate` requiere tu aprobación.
- Prompts y schemas **no se pegan a mano** en nodos: un nodo HTTP lee `GET /api/internal/contract/{prompt|schema}/{name}` de la app, servido desde `contract/v0.6/` y `src/contract/provider/`. Así un cambio de prompt es un commit, con su `prompt_version`.

#### 4.2 Credenciales en n8n (las creas tú en la UI)

| Credencial | Tipo | Uso |
|---|---|---|
| `shimi-webhook-auth` | Header Auth (`x-shimi-signature`) | Webhook de entrada desde Next.js |
| `shimi-internal` | Header Auth (`x-internal-secret`) | Llamadas de n8n a `/api/internal/*` |
| `openai-shimi` | OpenAI / Header Auth Bearer | Responses API |
| `supabase-service` | Header Auth (`apikey` + `Authorization: Bearer`) | RPC por REST `/rest/v1/rpc/*` |

#### 4.3 WF01 · Análisis (nodos)

| # | Nodo | Configuración | Si falla |
|---|---|---|---|
| 1 | Webhook `POST /shimi/analyze` | Header Auth; *Respond: Immediately* con `{run_id, status:"queued"}` | 401 |
| 2 | HTTP → `rpc/transition_run` | queued→running con `expected_version` | si no transiciona: parar (ya lo procesa otro) |
| 3 | HTTP → `/api/internal/contract/...` | trae prompt E, schema E strict, reglas E | failed `CONTRACT_UNAVAILABLE` |
| 4 | HTTP → OpenAI Responses (E) | solo `current`; `text.format` strict; timeout 120 s; *Retry on fail* 1 vez | → WF02 `MODEL_ERROR` |
| 5 | HTTP → `/api/internal/gate/e` | devuelve `{ok, evidence_hash, errors}` | `!ok` → `transition_run(running→needs_review)` + run_event |
| 6 | HTTP → `rpc/get_history_snapshot` | alumnos y `session_order` del input | historia vacía = `no_prior_history` explícito, no error |
| 7 | HTTP → contrato D | prompt D, rulebook, schema D strict | idem 3 |
| 8 | HTTP → OpenAI Responses (D) | E congelada + turnos + `next_curriculum` + historia; timeout 180 s; 1 retry | WF02 |
| 9 | HTTP → `/api/internal/gate/d` | schema completo + semántica determinista | `needs_review` con lista de claims |
| 10 | HTTP → `rpc/commit_analysis` | idempotency key del run | conflicto → `needs_review` |
| 11 | HTTP → `rpc/verify_and_mark_ready` | counts, IDs y hash esperados | no coincide → `failed READBACK_MISMATCH` |
| 12 | HTTP → `/api/internal/run-event` (en cada paso) | paso, latencia, tokens, modelo, versiones | no bloquea |

#### 4.4 WF02 · Manejador de errores

`Error Trigger` → `Code` (extrae `run_id` y nodo) → `rpc/mark_failed`. Se asigna como *Error workflow* en los ajustes de WF01 y WF03. Nunca sustituye el resultado por el ejemplo manual.

#### 4.5 WF03 · Regenerar Brief tras revisión

Webhook `POST /shimi/render-brief` → contrato 02b + subschema `group_teacher_brief` → Responses API → `/api/internal/gate/brief` → devuelve borrador a Next.js. **No escribe** `approved_verified`; eso ocurre en F6 cuando el docente confirma.

#### 4.6 Lado Next.js

- `POST /api/analyze`: valida input (schema 09), calcula `idempotency_key = sha256(session_id + hash(input))`, `create_run`, firma y llama al webhook de **producción**. Devuelve `run_id`.
- `GET /api/runs/:id`: estado + resultado solo si `ready` y verificado.
- `/api/internal/*`: exige `x-internal-secret`; nunca expuesto al navegador.
- n8n Cloud no ve `localhost`: trabaja contra un **preview de Vercel** o un túnel (`cloudflared tunnel`).

**Acuerdo.**
- Límites: n8n no contiene validaciones propias; nada de claves en JSON exportado; activar el workflow lo haces tú.
- Prueba: (a) run feliz con el fixture llega a `ready` y los valores leídos de Supabase coinciden con la respuesta del modelo; (b) doble submit no crea segundo run; (c) forzar JSON inválido (modelo con schema roto en un entorno de prueba) termina en `failed`/`needs_review`, nunca `ready`; (d) quitar historia da `no_prior_history`.

**Prompt (sesión 1: construir).**
```
Usa la skill n8n-workflow. Crea n8n/workflows/WF01_analyze.json, WF02_error.json y
WF03_render_brief.json según la sección F4 de docs/spec. Implementa en Next.js
/api/analyze, /api/runs/[id], /api/internal/gate/[kind], /api/internal/contract/[...path]
y /api/internal/run-event. Escribe scripts/n8n.mjs (pull|push|activate|run).
Haz push de los workflows SIN activarlos y dime qué credenciales debo crear en la UI.
```

**Prompt (sesión 2: verificar, después de que actives).**
```
Ejecuta los cuatro escenarios de prueba de F4 contra el webhook de producción. Para cada uno
guarda en evidence/F4/<escenario>/: request, id de ejecución n8n, filas de analysis_runs y
run_events leídas de Supabase, y estado final. Si algo no cuadra, no lo arregles todavía:
descríbeme la diferencia entre lo esperado y lo observado.
```

**Evidencia.** `evidence/F4/{happy,double_submit,bad_json,no_history}/`.

**Recorte / plan B.** Si n8n Cloud bloquea (webhook, timeouts, plan sin API), existe una ruta de contingencia: `src/orchestrator/runAnalysis.ts` con exactamente los mismos pasos y las mismas RPC, invocada por `/api/analyze`. Se usa solo si n8n no funciona a tiempo y se **declara** en la demo ("orquestación de respaldo en servidor"). Construirla cuesta ~30 min porque reutiliza gates y RPC.

---

### F5 · UI docente: Comprender · Decidir · Implementar (2 h, paralela a F4)

**Objetivo.** Tres pantallas del §18 que leen `GET /api/runs/:id`. Mientras F4 no esté lista, la UI se desarrolla con `07_example_E_NOT_EXECUTED.json` y `08_example_D_NOT_EXECUTED.json` **mostrando una banda visible "Ejemplo manual, no ejecución"**; esa banda solo desaparece con datos de un run `ready`.

**Contenido.**
- *Comprender*: 8 dimensiones como chips de condición (sin puntuaciones); cada claim abre el Evidence Explorer → sesión → turno → cita literal, contexto, apoyo, límite. Timeline de Language Progress.
- *Decidir*: una prioridad por alumno, regla M01–M10, razón actual + histórica, alternativa, hito; Teacher Guidance ligado al turno docente real.
- *Implementar*: una sola tarjeta de grupo, fases 3/5/5/2, adaptaciones A/B condicionales dentro de cada fase, material imprimible.
- Estados `queued/running/needs_review/failed` visibles; nunca ocultar un fallo.

**Prompt.**
```
Lee la sección 18 del spec principal y docs/styleguide.md. Construye las tres pantallas
leyendo un adaptador getRun(id) que, en modo demo-fixture, devuelve los ejemplos 07/08
con flag executed:false. Muestra la banda "Ejemplo manual" siempre que executed sea false.
Crea /lab con selector de variante de fixture y botón "Analizar". Escribe un script
Playwright que capture las tres pantallas y el Evidence Explorer abierto sobre una cita
histórica (S14) y guarde las capturas en evidence/F5/.
```

**Evidencia.** Capturas Playwright. 👩‍🏫 Luis valida en 5 minutos que puede leer la decisión y abrir la cita.

**Recorte.** Animaciones, exportar PDF y Explore quedan fuera. El Evidence Explorer no se recorta: es el corazón de la demo.

---

### F6 · Revisión docente y approved_verified (1 h 15)

**Objetivo.** `POST /api/runs/:id/review` con schema 10 y `base_version`; si cambia una prioridad, WF03 regenera el Brief, el docente lo confirma y `commit_review` versiona todo junto con readback.

**Acuerdo.**
- Límites: una recomendación rechazada nunca se guarda como efectiva; el grupo no queda aprobado con conflictos; no se reescribe historia.
- Prueba: S16 (aprobar y recargar lee la versión efectiva) obligatoria; S11 (cambiar prioridad de B regenera Brief coherente) si hay tiempo.

**Prompt.**
```
Implementa el flujo de revisión del contrato (sección "API / estados" y "Regeneración tras
revisión"). Aprobar sin cambios llama commit_review directamente. Cambiar una prioridad llama
WF03, muestra el borrador, y solo al confirmar llama commit_review. Prueba S16 y S11 y guarda
las filas de decision_versions y group_brief_versions antes y después en evidence/F6/.
```

**Recorte.** Si falta tiempo: solo "aprobar tal cual" + "rechazar y dejar pendiente". La regeneración se muestra como especificada, no como ejecutada.

---

### F7 · Evals, demo gate y evidencia (1 h)

**Objetivo.** `pnpm eval` corre las variantes clave contra el pipeline real y produce un informe; el demo gate de `06_expected_checks.md` queda marcado con evidencia real o como pendiente.

**Casos (evals/cases/).**

| Caso | Base | Grader |
|---|---|---|
| ref_AB ×3 (pass^3) | fixture completo | schema + gates deterministas; Luis revisa S01–S05 |
| swap_AB | S19 | determinista: la prioridad sigue a la evidencia (compara contra ref con IDs intercambiados) |
| mutate_T02 | S20 | humano + diff de interpretación |
| no_history | S06 | determinista: `no_prior_history`, cero refs históricas |
| no_B_evidence | S21 | determinista: M01 / `no_evidence` |
| curriculum_compatible | S09 | determinista: tema y objetivo conservados |
| curriculum_incompatible | S10 | determinista: `needs_review` |
| retry_same | S15 | determinista: un run, sin eventos duplicados |

**Prompt.**
```
Usa la skill demo-gate. Escribe scripts/eval.mjs que cree las variantes de evals/cases/
a partir del fixture (sin editar contract/v0.6/), las envíe por /api/analyze, espere el estado
final y aplique los graders deterministas. Guarda trazas completas en evals/runs/<ts>/ y un
resumen report.md con pass/fail, latencia y coste. Después lanza pedagogy-reviewer sobre ref_AB
y adjunta su informe. Marca en docs/progress.md qué pruebas S01–S23 tienen evidencia real y cuáles
siguen pendientes. No marques nada como aprobado sin el archivo de evidencia que lo respalde.
```

**Evidencia.** `evals/runs/<ts>/report.md` y el checklist del demo gate con enlaces.

---

### F8 · Endurecer la demo (30 min)

- Run de referencia pre-ejecutado **y** uno en vivo; si el vivo tarda, se muestra su estado real.
- Revisar que ninguna pantalla muestre el ejemplo manual sin banda.
- Guion de 3 minutos del §20 del spec, ensayado una vez con cronómetro.
- `docs/progress.md` final: qué está ejecutado, qué está especificado y qué está pendiente.

---

## 5. Reglas permanentes durante la construcción

1. **Nunca inventar resultados.** Si un paso no se ejecutó, la UI y los docs lo dicen.
2. **Readback antes de `ready` y de `approved_verified`.** Lo garantiza la base de datos, no el agente.
3. **El docente decide.** La IA propone; la revisión es del conjunto del grupo.
4. **Contrato congelado.** Cualquier cambio de contrato es un ADR y una conversación con Luis, no una edición.
5. **Evidencia en archivo.** "Hecho" significa que existe algo en `evidence/` o `evals/runs/`.
6. **Datos sintéticos solamente.** Nada real en el concurso.
7. **Sesiones cortas.** Al cerrar cada fase: actualizar `docs/progress.md`, commit, `/clear`.

---

## 6. Ruta mínima si quedan ~6 horas

Orden de construcción del spec §20, recortado:

1. F0 (30 min) → F1 solo checks críticos (45 min) → F2 con fila JSONB agregada (40 min)
2. F3 (1 h): E y D vivos validados
3. F4 solo WF01 + WF02 (1 h 15). Si n8n se atasca más de 30 min: plan B en servidor, declarado.
4. F5: Comprender + Evidence Explorer + Implementar (1 h 15)
5. F6: aprobar tal cual con readback (20 min)
6. Demo gate: S01–S05, S14, S16, S17 con evidencia real (20 min)

Lo que queda fuera se presenta como "especificado, no ejecutado".

---

## 7. Qué hace cada pieza del kit `.claude/`

| Pieza | Tipo | Cuándo actúa |
|---|---|---|
| `CLAUDE.md` | contexto inicial | cada sesión; mapa y reglas permanentes |
| `skills/shimi-contract` | skill | al tocar schemas, gates, prompts o datos del contrato |
| `skills/n8n-workflow` | skill | al crear o editar workflows y `scripts/n8n.mjs` |
| `skills/demo-gate` | skill | al verificar, evaluar o declarar algo "listo" |
| `agents/contract-auditor` | subagente, solo lectura | tras cada diff de F1–F6 |
| `agents/pedagogy-reviewer` | subagente, solo lectura | sobre salidas reales de D y Brief |
| `hooks/guard-contract.sh` | PreToolUse | bloquea editar `contract/v0.6/` y leer `.env*` |
| `hooks/post-edit-gates.sh` | PostToolUse | corre `pnpm test:gates` al editar `src/contract/` |
| `settings.json` permisos | deny / ask | deny: leer `.env`, `--force`, reset remoto; ask: `db push`, activar n8n, deploy prod |

Mantenlas cortas. Si una skill no se activa cuando debería, pide a Claude que reescriba su `description` en lugar de alargarla (S01E02).

---

## 8. Fuentes

- SHIMI v0.6: `SHIMI_Pedagogical_Decision_Engine_v0.6.md` §17–§20 y `implementacion/` (00–16).
- Curso megadev: S01E02 Steering Models Through Context, S01E04 Working with AI Harnesses, S01E05 Building Workflows, S02E01 Agentic Primitives, S02E05 Agent Reliability, S03E02 Translating Intent into Agent Work, S03E04 Verifying Product Outcomes, S04E02 Portable Agent Control Planes.
- Supuesto no verificado: disponibilidad de la API pública de n8n en tu plan Cloud y soporte exacto de keywords de JSON Schema en Structured Outputs strict del modelo que elijas. Ambos se comprueban en F3/F4 antes de depender de ellos.
