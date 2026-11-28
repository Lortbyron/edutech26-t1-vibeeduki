# Guía de estilo UI · SHIMI (variante B "Mesa del docente")

Fuente de marca: `Sitio web Shimi con movimiento/Shimi Guia de Estilo.dc.html` (guía v1 del sitio).
Maqueta de las 3 variantes comparadas: `design/variantes-ui.html` (se eligió la B).
Tokens en código: `src/app/globals.css`. Componentes de marca: `src/components/Shimi.tsx`.

**Idea:** la marca vive en el marco (logo, títulos, Shimi y color); el dato vive en una letra
legible. El docente lee mucha evidencia, así que el cuerpo no va a mano.

## 1. Color

| Token | Hex | Uso | Clase Tailwind |
|---|---|---|---|
| `--crema` | `#F9F4E8` | Fondo de página, barra lateral, campos | `bg-crema` / `bg-paper` |
| `--papel` | `#FCF9F1` | Panel principal de la app | `bg-papel` |
| `--card` | `#FFFDF8` | Tarjetas | `bg-card` |
| `--ink` | `#1E3FA8` | Texto, trazo, botón primario. **Único color de línea** | `text-ink`, `bg-ink` |
| `--muted` | `#5C6B9C` | Texto secundario | `text-muted` |
| `--line` | `#E2DACB` | Bordes de tarjeta y campo | `border-line` |
| `--gris` | `#C9C2B8` | Divisores y bordes punteados | `border-gris` |
| `--polvo` | `#D6E1F4` | Estado activo, chips de evidencia, foco | `bg-polvo` |
| `--arcilla` | `#E8D5C3` | Alumno en posición par (A) | `bg-sa-soft` |
| `--miel` | `#FAEBCB` | Alumno en posición impar (B), "con apoyo" | `bg-sb-soft` |
| `--pill` | `#EDE7DB` | Etiquetas neutras | `bg-pill` |

Estados (cálidos, nunca neón): `ok #2E7D5B / #DDEBDD`, `warn #9A5B12 / #F6E3C4`,
`bad #A8322B / #F2D6D0` → `text-ok bg-ok-soft`, `text-warn bg-warn-soft`, `text-bad bg-bad-soft`.

Proporción aproximada: crema 60 · tinta 15 · polvo 12 · arcilla/miel 8 · gris 5.
El color de alumno se asigna por **orden** en `participants`, nunca por nombre (no hardcodear A/B).

## 2. Tipografía

| Rol | Fuente | Clase | Dónde |
|---|---|---|---|
| Display | Caveat 700 | `font-display` | H1 (`text-4xl sm:text-5xl`), títulos de tarjeta (28px), cifras KPI (34px). Nunca en párrafos ni en mayúsculas |
| Mano | Patrick Hand | `font-hand`, `.eyebrow` | Eyebrows en mayúsculas espaciadas (0.28em), mensajes de Shimi |
| UI / cuerpo | Nunito | `font-sans` (por defecto) | Todo el texto de lectura, formularios, tablas, botones |
| Código | Geist Mono | `font-mono` | Transcripciones, IDs de evidencia, hashes |

Una decisión pedagógica (frase larga) va en Nunito bold `text-lg`, no en Caveat.

## 3. Forma

- Panel de app `rounded-3xl`, tarjetas `rounded-[18px]`, campos `rounded-[10px]`, chips y botones `rounded-full`.
- Sin sombras duras. Profundidad = cambio de fondo (crema → papel → card) + borde `line`.
- Divisores punteados en `gris` para separar zonas "de borrador" (asistente, material imprimible).

## 4. Componentes

- **AppShell**: barra lateral de 240px (logo, navegación, asistente Shimi) + contenido. Bajo `lg`
  la barra pasa arriba y el asistente se oculta (el estado se muestra junto al título).
- **NavItem**: círculo de 22px con número/letra; `✓` relleno en tinta cuando el paso está completo; fondo `polvo` cuando está activo.
- **Botones**: `.btn` primario tinta sobre crema; `.btn-2` contorno tinta, hover `polvo`; terciario = texto subrayado.
- **Campo**: `.inp` fondo crema, borde `line`, foco borde tinta + halo `polvo` de 3px.
- **Chip de evidencia**: `bg-polvo` mono 11px; histórico = borde punteado `gris` y prefijo `↺`.
- **KPI**: tarjeta con cifra en Caveat 34px y etiqueta 11px extrabold mayúsculas. Solo cifras calculadas del run real.
- **Badge de estado**: píldora con el par `*-soft`/texto del estado.

## 5. Shimi según el estado

Shimi **refleja** el estado que pone el servidor; nunca lo decide ni lo adelanta.

| Estado | Pose |
|---|---|
| `queued` | mirando |
| `running` | pensando |
| `needs_review` | curioso |
| `ready` | sorprendido |
| `failed` | durmiendo (sin flotar) |
| `example_not_executed` | base |

En la entrada: base (vacío) → mirando (faltan datos) → curioso (gate falló) → sorprendido (gate OK) → pensando (enviando).
Sprites: `public/shimi/*.png` (tinta sobre transparente, recortados del tablero de marca).

## 6. Movimiento

Blando, como arcilla. `shimi-float` (2.4 s, ±8px, ±2°) en reposo; `shimi-pop` (0.8 s, rebote) al cambiar de pose;
hover de botón primario sube 1px. Todo se apaga con `prefers-reduced-motion`.
Rápido 0.2–0.4 s (hover) · medio 0.8 s (apariciones) · lento 2–3 s (bucles).

## 7. Voz

Tuteo cercano y preguntas abiertas ("¿Qué pasó en tu clase?"), pero sin maquillar la verdad del sistema:
los avisos de "no validado", "ejemplo manual" y "no ejecutado" se escriben literal y en banda de color sólido.

## 8. Landing (`/`)

Mezcla: predomina la variante C "Pizarra de tinta" (bloques `bg-ink` con puntos `board-dots`, notas
adhesivas por alumno, hoja con cinta `tape`), con secciones de la variante A "Cuaderno" sobre crema
(pasos 01–04 en tarjetas de color plano, números en Caveat, subrayado a mano, etiquetas rotadas).
Ritmo: tinta → crema → tinta → crema → tinta. La app de trabajo (variante B) empieza en `/nueva`.

- Shimi va siempre sobre crema (círculo `bg-crema` o tarjeta): sus sprites son tinta sobre transparente.
- El ejemplo de "Qué recibes" lleva el aviso literal "EJEMPLO ILUSTRATIVO · NO ES UNA SALIDA DE IA".
  Sin métricas, testimonios ni logos inventados.
- Movimiento sin librerías (`src/components/landing/Reveal.tsx` + CSS): aparecer al hacer scroll,
  trazos que se dibujan, etiquetas que caen y se balancean, marquesina, aplastar al pasar el cursor.
  El contenido solo se oculta cuando el script ya corre (`.reveal-on`), y todo respeta `prefers-reduced-motion`.
