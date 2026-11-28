# Datos · origen y confirmación de que son sintéticos

**Todos los datos del repositorio son sintéticos.** No contienen datos reales de estudiantes, familias ni docentes.

| Dónde | Qué es | Origen |
|---|---|---|
| `contract/v0.6/05_fixture_AB.json`, `05b_history_fixture.json`, `05c_next_curriculum.json`, `09_example_input.json` | Clase actual A/B, dos clases anteriores y próximo currículo | Redactados a mano por el equipo; etiquetados `synthetic_data: true` y `authored_synthetic_not_executed` |
| `contract/v0.6/07_*_NOT_EXECUTED.json`, `08_*`, `15_*` | Ejemplos manuales de salida | Escritos a mano; la app los muestra con banda «Ejemplo manual · no ejecución» |
| `demo-runs/`, `evidence/` | Ejecuciones reales de IA sobre esas entradas sintéticas | Generadas durante el evento |
| `evidence/custom_input_HOBBY-001.json` | Transcripción nueva para probar generalización | Inventada durante el evento |

Los estudiantes se identifican con códigos (`STUDENT_A`, `STUDENT_B`…) o nombres ficticios.

## En un despliegue real (estudiantes menores de edad)
- Solo transcripciones anonimizadas, con autorización de familias e institución y minimización (sin nombres, códigos por alumno).
- Datos solo en servidor (Supabase con RLS sin acceso público, claves solo en el servidor), proveedor de IA sin
  retención de datos y borrado a petición; cumplimiento de la LOPDP.
- El formulario exige confirmar que la transcripción es sintética; en producción se sustituiría por el flujo de consentimiento.
