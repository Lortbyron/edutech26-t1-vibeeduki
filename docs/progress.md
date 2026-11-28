# Progreso SHIMI mini v0.6

Ruta elegida: **lean primero** (una app Next.js 16, orquestación en servidor = plan B declarado del spec F4). n8n y Supabase solo si sobra tiempo.

| Fase | Estado | Evidencia / notas |
|---|---|---|
| F0 Arnés + contrato congelado | ✅ hecho | `contract/v0.6/` (copia literal + `SHA256SUMS`), `evidence/F0/validate_offline.txt` (PASS, 24/24). Falta carpeta `starter/` (skills/hooks) del spec: no estaba en el paquete. |
| F1 Gates TS | ✅ hecho | `src/contract/gates.ts`, `pnpm test:gates` 28/28 → `evidence/F1/vitest.txt` (baseline + mismos 24 defectos del Python). `parity.mjs` no hecho. |
| F2 Persistencia | 🟡 lean | `src/server/store.ts`: JSON en disco, idempotencia, versión optimista, `ready`/`approved_verified` solo tras readback. Supabase pendiente. |
| F3 Responses API strict | 🟡 código listo, sin ejecutar | `src/server/llm.ts`, `src/contract/provider/toStrict.ts` (quita uniqueItems/minLength). Falta `OPENAI_API_KEY`. |
| F4 Orquestación | 🟡 plan B en servidor | `src/server/orchestrator.ts` (E→gateE→historia→D→gateD→commit→readback). Probado: sin clave → `failed MODEL_NOT_CONFIGURED`; doble submit → mismo run. n8n pendiente. |
| F5 UI | ✅ hecho | `/` entrada (pegar/subir, roles, currículo, historia), `/runs/[id]` Comprender/Decidir/Implementar/Trazas + Evidence Explorer; `/runs/example` con banda "Ejemplo manual". |
| F6 Revisión | 🟡 recorte | Aprobar/rechazar con readback. Ajuste + regeneración 02b especificado, no ejecutado. |
| F7 Evals | ⏳ pendiente | |
| F8 Demo | ⏳ pendiente | |

Pruebas S01–S23: ninguna semántica ejecutada aún con IA real.
