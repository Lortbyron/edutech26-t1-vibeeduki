# ADR-006 · Adaptación del schema al proveedor (Structured Outputs)

El contrato `contract/v0.6/*.schema.json` no se edita. `src/contract/provider/toStrict.ts` genera la variante que acepta
cada proveedor; **después de parsear, la salida se valida siempre con el schema completo del contrato y los gates**,
así que ninguna simplificación relaja la verificación.

| Proveedor | Cambio | Afecta a gates |
|---|---|---|
| OpenAI / OpenRouter / Codex | quitar `uniqueItems`, `minLength`, `maxLength`, `$schema`, `$id` | No (se validan después con ajv) |
| Anthropic | lo anterior + quitar `minimum`, `maximum`, `minItems`, `maxItems`, `multipleOf` | No (ídem) |
| Anthropic | `type: [X, "null"]` + `enum` con `null` → `anyOf: [{type: X, enum sin null}, {type: "null"}]` (mismo conjunto de valores) | No |
| Anthropic | Si el schema es demasiado grande para la decodificación restringida («compiled grammar is too large», ocurre con D v0.6), se repite la petición **sin** `output_config.format`, con el schema en las instrucciones. Se registra en `run_events` (modelo · modo). | No: schema completo + gates igual; si falla → regeneración → `needs_review` |
