# Progreso SHIMI mini v0.6

Ruta elegida: **lean primero** (una app Next.js 16, orquestación en servidor = plan B declarado del spec F4). n8n y Supabase solo si sobra tiempo.

| Fase | Estado | Evidencia / notas |
|---|---|---|
| F0 Arnés + contrato congelado | ✅ hecho | `contract/v0.6/` (copia literal + `SHA256SUMS`), `evidence/F0/validate_offline.txt` (PASS, 24/24). Falta carpeta `starter/` (skills/hooks) del spec: no estaba en el paquete. |
| F1 Gates TS | ✅ hecho | `src/contract/gates.ts`, `pnpm test:gates` 28/28 → `evidence/F1/vitest.txt` (baseline + mismos 24 defectos del Python). `parity.mjs` no hecho. |
| F2 Persistencia | ✅ | `src/server/store.ts` + `persist.ts`: Supabase JSONB (demoShimi, RLS) o archivo local; idempotencia, versión, `ready`/`approved_verified` solo tras readback. |
| F3 Proveedor LLM | ✅ ejecutado con Codex CLI | Interruptor `LLM_PROVIDER=openai|codex`. Run real `evidence/F3/run-2026-11-28-f6872949/run.json`: E 61 s (26k tok) gate PASS, D 250 s (48k tok) gate PASS a la primera, readback OK → ready. Ruta OpenAI API aún sin clave. |
| F4 Orquestación | 🟡 plan B en servidor | `src/server/orchestrator.ts` (E→gateE→historia→D→gateD→commit→readback). Probado: sin clave → `failed MODEL_NOT_CONFIGURED`; doble submit → mismo run. n8n pendiente. |
| F5 UI | ✅ hecho | `/` landing (pizarra C + cuaderno A) · `/nueva` entrada (pegar/subir, roles, currículo, historia), `/runs/[id]` Comprender/Decidir/Implementar/Trazas + Evidence Explorer; `/runs/example` con banda "Ejemplo manual". Rediseño con marca Shimi (variante B "Mesa del docente", elegida entre 3 en `design/variantes-ui.html`): guía `docs/design-system.md`, tokens `src/app/globals.css`, `src/components/Shimi.tsx` (AppShell + Shimi según estado real del run). tsc/lint OK, gates 28/28, revisado en navegador `/`, `/runs/example` y un run real. |
| F6 Revisión | 🟡 recorte | S16 ✅ en UI: aprobar → `approved_verified` tras readback, persiste al recargar; base_version vieja → 409 (`evidence/F6/`). Ajuste + regeneración 02b especificado, no ejecutado. |
| F7 Evals | 🟡 parcial | Runs reales (Codex), los dos `ready` a la primera: S06 sin historial → `no_prior_history`, 0 refs históricas, sin decisión previa (`evidence/F7/S06_no_history/`); transcripción nueva HOBBY-001 (otros alumnos, currículo 50/12 min) → currículo respetado, fases 2/4/4/2 (`evidence/F7/custom_HOBBY-001/`, entrada en `evidence/custom_input_HOBBY-001.json`). Revisión semántica humana pendiente. |
| F8 Demo | ⏳ pendiente | |

Pruebas S01–S23: run real A/B existe (Codex); revisión semántica de Luis S01–S05 pendiente. Duda a revisar: A `followup_status=observed_different` frente a decisión HIST-A-002.

## Evaluación de Luis/Yoshi (28-nov, PDF "Primera evaluación de SHIMI Beta v0.6") → cambios
| Pedido | Estado | Dónde |
|---|---|---|
| P1 Visión global del alumno primero | ✅ | Vista `Resumen` en `/runs/[id]` (`src/app/runs/[id]/Resumen.tsx`) |
| P1 Historia de una capacidad (evolución comunicativa) | ✅ | `Resumen` → Evolución comunicativa + repertorio con «aparece en el plan» |
| P1 Intervención docente visible | ✅ | `Resumen` → Tu intervención pedagógica (turnos literales) |
| P1 Material listo para usar + 9 criterios del Brief | ✅ | `Resumen` → Lista para tu próxima clase (criterios = comprobación estructural) |
| Language Progress en lenguaje docente | ✅ | etiquetas en `Resumen.tsx` (`lpLabel`), enum original visible en pequeño |
| Vistas inaccesibles sin clic | ✅ | enlaces `?vista=` |
| Formulario para el profesor (3 pasos) | ✅ | `src/app/nueva/page.tsx` |
| Landing (problema, titular, regla de apoyos) | ✅ | otra sesión, commit 735ed22 |
| Clasificación de apoyos | ✅ re-ejecutado | ADR-007 + `SUPPORT_NOTE`. Run `run-2026-11-28-2f130730` (Codex medium, guardado en Supabase, `evidence/F7/ref_AB_ADR007_codex_medium/`): T06 de B pasa de guided_question a none_observed; comprensión de B pasa de «con apoyo» a independent_observed (revisar con Luis si no es excesivo). Latencia igual (E 52 s, D 241 s) |
| P0 Análisis en vivo publicado | ✅ | Vercel con Anthropic + Supabase; run `run-2026-11-28-1fddb490` vía `/api/intake`: E 25 s, D 227 s en invocación aparte (límite Hobby 300 s), ready verificado. Antes: tablas creadas | Supabase `demoShimi` (fchobesvcozfdiuwxbmo): `shimi_runs`/`shimi_idem` con RLS sin políticas, anon/authenticated sin privilegios (verificado). Falta service role key, clave y modelo OpenRouter |
| n8n | ✅ activo | WF01 (formulario → filtro de privacidad → /api/intake → espera → Gmail) y WF02 (alertas) en minishimi.app.n8n.cloud; JSON en `n8n/workflows/` |

## Comparación de proveedores (caso A/B, historial sembrado, ADR-007)
| Proveedor | E | D | Gate D | Total | Evidencia |
|---|---|---|---|---|---|
| Codex CLI `gpt-6.2-sol` high | 61 s | 250 s | PASS 1er intento | ~5 min | `evidence/F3/run-2026-11-28-f6872949/` (sin ADR-007) |
| Codex CLI `gpt-6.2-sol` medium | 52 s | 241 s | PASS 1er intento | ~4 min 50 | `evidence/F7/ref_AB_ADR007_codex_medium/` |
| Anthropic `claude-opus-5-5` effort medium | 36 s | 190 s | PASS 1er intento | ~3 min 46 | `evidence/F3/anthropic_opus55_AB/` |

Anthropic: E con json_schema estricto; D con el schema en las instrucciones porque la gramática de D v0.6 es demasiado grande para el modo estricto (ADR-006). Validación completa del contrato después en ambos casos.

