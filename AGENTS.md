# AGENTS.md — 03-tetris

Tetris en JavaScript vanilla con canvas y CSS.

## Stack

- HTML
- CSS
- JavaScript (sin dependencias)

## Comandos

| Comando | Uso |
|---|---|
| `npx serve .` o `python3 -m http.server 8000` | Servidor local (o abrir `index.html`) |

## Estructura

| Ruta | Contenido |
|---|---|
| `index.html` | Tableros `#board` y `#next-canvas` |
| `style.css` | Estilos |
| `game.js` | Lógica completa |
| `.github/workflows/` | Workflows de Claude (review, triage) |

## Arquitectura

- Un solo script: constantes, estado del tablero, bucle de caída y render sobre canvas.

## Convenciones

- Mantener `'use strict'` al inicio de `game.js`.
- ES6+: `const`/`let`, arrow functions, spread; sin `var`.
- Sin linter ni formateador.
- Constantes al inicio de `game.js`: `COLS`, `ROWS` (tablero), `BLOCK` (px por celda), `COLORS` (7 piezas), `LINE_SCORES` (puntos 1–4 líneas), `dropInterval` (1000 ms inicial).

## Precauciones

- Si cambias `COLS`, `ROWS` o `BLOCK`, actualizar `width`/`height` en `index.html`: `#board` = `COLS×BLOCK` × `ROWS×BLOCK`; `#next-canvas` es independiente (120×120).

Más detalle en [README.md](./README.md).
