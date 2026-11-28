# PRIOR_WORK · trabajo previo y componentes de terceros

Todo el **código** de este repositorio se escribió durante el evento (desde el kick-off del viernes 27-nov, 17:00 UTC-5);
el primer commit es del sábado 28-nov 00:57. Lo que no se escribió en el evento:

## Diseño y especificación del equipo (preparados antes del evento)
- `shimimini/SHIMI_Pedagogical_Decision_Engine_v0.6.md` / `.pdf`: especificación pedagógica y técnica de SHIMI (Luis y Lord Byron).
- `shimimini/implementacion/` (copiado literal en `contract/v0.6/`): contrato v0.6 — prompts E/D/02b, JSON Schemas,
  rulebook, política M01–M10, fixtures sintéticos A/B escritos a mano y el validador offline `11_validate_offline.py`.
- `SHIMI_build_spec_claude_code.md`: plan de construcción por fases.
- Los documentos maestros RC2 en los que se basa la metodología **no** se incluyen.

## Plantillas, librerías y servicios
- Scaffold `create-next-app` (Next.js 16).
- Librerías open source: Next.js, React, Tailwind CSS, ajv / ajv-formats, Vitest, `@anthropic-ai/sdk`, `openai`.
- Fuentes de Google Fonts (Geist, Fraunces/Caveat, Patrick Hand, Nunito, según `src/app/layout.tsx`).
- Identidad visual de Shimi (personaje y guía de estilo) proporcionada por el equipo; sprites en `public/shimi/`.
- Servicios: Vercel (hosting), Supabase (Postgres), API de Anthropic, opcionalmente OpenAI / OpenRouter / Codex CLI.
