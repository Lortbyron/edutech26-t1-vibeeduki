# Progreso SHIMI mini v0.6

Ruta elegida: **lean primero** (una app Next.js 16, orquestación en servidor = plan B declarado del spec F4). n8n y Supabase solo si sobra tiempo.

| Fase | Estado | Evidencia / notas |
|---|---|---|
| F0 Arnés + contrato congelado | ✅ hecho | `contract/v0.6/` (copia literal + `SHA256SUMS`), `evidence/F0/validate_offline.txt` (PASS, 24/24). Falta carpeta `starter/` (skills/hooks) del spec: no estaba en el paquete. |
| F1 Gates TS | ✅ hecho | `src/contract/gates.ts`, `pnpm test:gates` 28/28 → `evidence/F1/vitest.txt` (baseline + mismos 24 defectos del Python). `parity.mjs` no hecho. |
| F2 Persistencia | 🟡 lean | `src/server/store.ts`: JSON en disco, idempotencia, versión optimista, `ready`/`approved_verified` solo tras readback. Supabase pendiente. |
| F3 Proveedor LLM | ✅ ejecutado con Codex CLI | Interruptor `LLM_PROVIDER=openai|codex`. Run real `evidence/F3/run-2026-11-28-f6872949/run.json`: E 61 s (26k tok) gate PASS, D 250 s (48k tok) gate PASS a la primera, readback OK → ready. Ruta OpenAI API aún sin clave. |
| F4 Orquestación | 🟡 plan B en servidor | `src/server/orchestrator.ts` (E→gateE→historia→D→gateD→commit→readback). Probado: sin clave → `failed MODEL_NOT_CONFIGURED`; doble submit → mismo run. n8n pendiente. |
| F5 UI | ✅ hecho | `/` entrada (pegar/subir, roles, currículo, historia), `/runs/[id]` Comprender/Decidir/Implementar/Trazas + Evidence Explorer; `/runs/example` con banda "Ejemplo manual". |
| F6 Revisión | 🟡 recorte | Aprobar/rechazar con readback. Ajuste + regeneración 02b especificado, no ejecutado. |
| F7 Evals | ⏳ pendiente | |
| F8 Demo | ⏳ pendiente | |

Pruebas S01–S23: run real A/B existe (Codex); revisión semántica de Luis S01–S05 pendiente. Duda a revisar: A `followup_status=observed_different` frente a decisión HIST-A-002.
