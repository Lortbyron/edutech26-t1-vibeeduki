# ADR-007 · Clasificación de apoyos: situación comunicativa ≠ apoyo

**Estado:** aceptado · 2026-11-28 · validado por Luis (Yoshi), evaluación "Primera evaluación de SHIMI Beta v0.6" §4.
**Contrato:** `contract/v0.6/` NO se edita. La precisión se añade como nota del servidor en los prompts E y D
(`src/server/orchestrator.ts`, `SUPPORT_NOTE`), con su procedencia, y se registra aquí.

## Problema
En el run A/B la dimensión *comprensión* de B quedó como «Con apoyo» porque respondió a una pregunta abierta del
docente. Responder a una pregunta no es necesariamente apoyo a la comprensión: la pregunta puede ser la condición
normal de la interacción. Si no se distingue, casi cualquier conversación guiada se clasificaría como comprensión asistida.

## Decisión
Distinguir tres funciones del turno docente:
1. **Consigna o pregunta que crea la situación comunicativa** (abre el turno, no da recursos): no es apoyo a la
   comprensión ni a la formulación. En E, `support` no debe ser `guided_question` solo por eso; si no hubo otra ayuda,
   `none_observed` (y la exposición previa, si consta, como `prior_teacher_exposure`).
2. **Intervención que ayuda a comprender** (reformula, simplifica, ejemplifica la pregunta): apoyo a la comprensión.
3. **Intervención que da recursos para formular** (modelo, palabra, inicio de frase, sentido sugerido): apoyo a la
   formulación (`immediate_teacher_model`, `suggested_meaning`, `scaffolding`).

En D, `language_profile.status = supported` para *comprehension* solo con evidencia del tipo 2.

Además, la regla de la landing «apoyos después del intento, nunca antes» se sustituye por: *proporcionar apoyo cuando
sea pedagógicamente necesario y conservar las condiciones bajo las que se produce la evidencia* (modelar antes de una
tarea es válido si se registra como exposición).

## Consecuencias
- Cambia la interpretación del modelo, no los schemas ni los gates.
- Los runs anteriores (demo-runs/) se generaron sin esta nota; se re-ejecutan para comparar.
