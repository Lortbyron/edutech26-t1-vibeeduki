# AI_USAGE · uso de inteligencia artificial

## Para construir el proyecto
- **Claude Code (Anthropic, modelo Claude Opus 5.5)**: asistente de programación durante todo el hackathon. Generó y
  modificó la mayor parte del código (Next.js, gates en TypeScript, orquestador, proveedores, UI), ejecutó tests y
  despliegues, y redactó documentación (README, ADR, este archivo). Una segunda sesión de Claude Code trabajó la
  landing y la identidad visual.
- **Criterio humano:** el equipo fijó el alcance, el stack y las prioridades; Luis validó la pedagogía (su evaluación
  escrita del 28-nov guió el rediseño de la vista del profesor y el ADR-007). Las decisiones quedan en `docs/decisions/`
  y el estado real, con evidencia, en `docs/progress.md`.
- **Salvaguardas:** el contrato pedagógico (`contract/v0.6/`) está congelado y no lo editó la IA; cada cambio
  pedagógico es un ADR validado por Luis. Los resultados presentados como ejecutados tienen archivo de evidencia.

## Dentro del producto (en ejecución)
- Un modelo de lenguaje propone la **evidencia (fase E)** y la **decisión pedagógica y el plan de grupo (fase D)**.
  En la demo: **Claude Opus 5.5** vía API de Anthropic; el código también admite OpenAI, OpenRouter y Codex CLI
  (`LLM_PROVIDER`). Se probaron Codex CLI (`gpt-6.2-sol`) y Claude Opus 5.5 (comparación en `docs/progress.md`).
- Toda salida del modelo se valida con el schema del contrato y con gates deterministas; si no pasa, no se marca como
  lista. **La IA propone; el docente aprueba.** SHIMI no diagnostica, no puntúa ni infiere emociones.
