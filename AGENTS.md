# AGENTS.md

## Run
- No toolchain: no build, bundler, package manager, lint, or tests. To run, open `public/index.html` directly in a browser (no dev server needed).
- Vue 3 and Interact.js load from CDNs (unpkg/jsdelivr), so the app requires internet access.

## Architecture
- The entire app is a single self-contained `public/index.html` (inline CSS + JS). Vue 3 (global build, Composition API) + Interact.js for drag/gesture handling. No ES modules — new code goes inline in this same file.
- `README.md` is the product spec (in Spanish), not just docs: it defines the target mechanics — floating/swappable windows, the draggable "puntero" with corner gestures, deck/spread screens, and the admin.
- `public/index.html` implements SPEC 01 (`specs/01-carta-y-puntero.md`) through SPEC 09 (`specs/09-soporte-mazos-imagenes.md`): a centered 8:13 card showing the top of the 78-card deck and a draggable "puntero" that returns to center on release with a live coordinates zone (top card and spread status). Gestures follow SPEC 04: cardinal drags past the threshold complete that side's gesture — left advances to the next card, right brings the bottom card back to the top, up places the top card (face or back as currently viewed) into the active position of the spread, removing it from the deck, and down flips between back and face — while corner-ward drags complete no card gesture (the edge semicircle or corner quadrant lights up), except the top-left corner, which opens the spreads screen. SPEC 05 adds the 2 s long-press shuffle; SPEC 06 adds the full-screen spreads view with map-style zoom/pan; SPEC 07 adds double-tap placement/flip; SPEC 08 adds the in-memory default-spread admin (three cards and Celtic cross, JSON view, «Usar como default»); SPEC 09 adds structured decks (`rws`) and card/back images with text/gradient fallback; SPEC 11 (`specs/11-organizacion-recursos-mazos.md`) moves each deck into `public/decks/[deckId]/`, with metadata in `deck.json` and images in `img/`, superseding the locations from SPEC 09.
- Current behavior: the app starts with `celtic-cross` and does not read or write `localStorage`; the SPEC 08 persistence/fallback is not implemented yet. SPEC 10 (`specs/10-refactor-identificadores-ingles.md`) renamed all code identifiers to English; comments, UI text, card/position names, deck data, and asset paths stay in Spanish.
- Approved specs live in `specs/` (states: Borrador/Aprobado/Implementado). Implement them with the `/spec-impl` workflow, one branch `spec-NN-slug` per spec.

## Conventions
- Write identifiers in American English (camelCase JS, kebab-case CSS, `UPPER_SNAKE_CASE` constants, `*Ref` DOM refs, `on*` handlers, `is*` booleans); write comments and UI text in Spanish (e.g., `cardRef`, `isDragging`). Keep visible data (card/position names, deck names and descriptions, asset paths) in Spanish.
- Draggable/gesture targets need `touch-action: none` or mobile browsers will intercept touches as scroll.
