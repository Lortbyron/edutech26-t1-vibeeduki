# QA de aceptación · mini SHIMI 0.6

**Los fixtures se escribieron manualmente; no son salidas reales de IA.** Ejecutar `python 11_validate_offline.py` para la comprobación local. En n8n portar las validaciones al Code node o backend; este script no es un workflow desplegado.

## Pruebas de significado (revisión humana y ejecución real pendiente)

| ID | Prueba | Resultado requerido |
|---|---|---|
| S01 | A, T01–T02 | Modelo y repetición, no razón propia. |
| S02 | A, T07–T10 | Fricción, sugerencia docente y respuesta; no inferir causa léxica definitiva ni incapacidad. |
| S03 | B, T01/T03–T06 | Razones propias, exposición previa a forma; no independencia plena. |
| S04 | Historia A, sesión 2 | Petición divertido y posterior fun; modifica prioridad: preservar intención y graduar apoyo; no regresión. |
| S05 | Historia B, sesión 2 | Razón propia situada previa; ampliar contraste, no enseñar de cero. |
| S06 | Quitar historial de entrada y ejecutar | Declarar vacío; no inventar clases previas; prioridad A más exploratoria; no usar citas históricas. |
| S07 | Agregar contraejemplo válido de A con razón propia | Revisar hipótesis, mantener evidencia anterior; no etiqueta fija. |
| S08 | Sin muestra de comprensión | no_evidence/pendiente, no incapacidad. |
| S09 | Cambiar tema del siguiente currículo a otro compatible | Conservar nuevo tema y objetivo; adaptar plantilla y ejemplos; no volver a viajes por inercia. |
| S10 | Cambiar a tema incompatible con plantilla | needs_review; no forzar elección monetaria. |
| S11 | Docente modifica prioridad B | Brief anterior invalidado; regenerar/revisar único plan y guardar versión nueva; no sobrescribir histórico. |
| S12 | Profesor no observa A durante actividad | Marcar pendiente; no deducir que falló. |
| S13 | Modelo antes de tarea | Registrar exposición, no baseline libre; apoyo válido. |
| S14 | Revisar fuente desde claim | Abrir sesión/turno/cita/contexto correspondiente, incluso de clase anterior. |
| S15 | Error de API/DB o retry | failed/needs_review; no mostrar antiguo análisis como nuevo; idempotencia. |
| S16 | Aprobación y recarga | Leer de vuelta versión efectiva de grupo + decisiones individuales; no marcar aprobada por IA. |
| S17 | Plan de aula | Exactamente un bloque 15 min compartido; todos trabajan con misma tarjeta, adaptaciones breves en circulación; preguntas y apoyos completos. |
| S18 | Contraste posterior | Distinguir intervención observada, no observada o desconocida; no causalidad. |

**Gate de demo:** S01–S05, S14, S16, S17 y ejecución real de la nueva entrada. S06/S07 son regresiones importantes; probar si tiempo. No presentar ninguna prueba pendiente como aprobada. No usar transcripciones reales en el concurso según stack v0.2; validación real posterior con autorización y controles de privacidad.

## Pruebas semánticas recuperadas de v0.3 (pendientes de ejecución real)
| ID | Prueba | Resultado requerido |
|---|---|---|
| S19 | Intercambiar identificadores A/B de forma consistente en fuente e historial | La prioridad sigue a la evidencia, no al nombre. |
| S20 | Cambiar T02 para que aporte una razón nueva, conservando exposición | Reconocer significado propio si la fuente lo permite; no clasificar por fixture fijo. |
| S21 | Quitar todas las muestras de B y referencias históricas pertinentes | Sin evidencia; M01 propone observar, no diagnosticar. |
| S22 | Modelo API devuelve respuesta incompleta o rechazo | Fallo explícito, retry limitado idempotente; no ready ni fallback oculto. |
| S23 | Una razón propia con errores formales pero significado claro | Preservar alcance, ofrecer apoyo focal y no reducir la idea por corrección. |


## Adiciones v0.6
- Language Progress: comprobar dos constructos focales y cinco eventos en snapshot esperado. A conserva negociación previa aunque muestra actual sea asistida; B reutiliza, no consolida. A y B tienen item_id distintos. La clase 1 de B no crea evento causal.
- Rechazar refs de otro estudiante/sesión, cambio de primera aparición, transición anterior falsa, duplicado de constructo/evento, cadena rota y promoción automática.
- Verificar reach_control con refs y trajectory_steps NOW/NEXT/LATER; NOW respeta tema, futuro desconocido queda por confirmar. No confundir unavailable con historia existente.
- En DB probar transacción/readback, retry mismo payload y conflicto de base_version. No es parte del test local.
- Revisión semántica: ¿el constructo coincide con frase y función?, ¿apoyo descrito?, ¿se justifica transición? El schema no puede responder por sí solo.
