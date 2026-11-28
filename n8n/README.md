# n8n · automatizaciones de SHIMI

n8n **orquesta alrededor del motor**; la lógica pedagógica, las validaciones (gates) y el guardado viven en la app.

| Workflow | Qué hace |
|---|---|
| `workflows/WF01_prepara_mi_proxima_clase.json` | Formulario n8n → **filtro de privacidad** determinista (`privacy-filter.js`: correos, teléfonos/cédulas, enlaces, «me llamo…», hablantes con nombre propio en vez de código) → si hay datos personales, **no se envía a la IA** y se avisa al docente → si está limpia, `POST /api/intake` (cabecera `x-shimi-secret`) → espera y consulta `GET /api/runs/:id/summary` → correo **«Tu próxima clase está lista»** con la prioridad por estudiante y el enlace a la ruta pedagógica, o aviso honesto si quedó en «requiere revisión» o falló. |
| `workflows/WF02_alertas_error.json` | Error Trigger: si WF01 falla, correo al equipo técnico. Nunca se envía un resultado sustituto. |

## Importar
1. Credenciales en n8n (solo desde la interfaz, nunca en el JSON): **Gmail OAuth2** `gmail-shimi` y **Header Auth** `shimi-intake` (nombre `x-shimi-secret`, valor = `SHIMI_INTAKE_SECRET` del servidor).
2. Importa WF02 y luego WF01; sustituye los marcadores `REPLACE_*` (ids de credenciales, id de WF02, correo del equipo).
3. Activa WF01: el formulario queda publicado en su URL de producción.
