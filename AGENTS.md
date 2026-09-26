# AGENTS.md

## Run
- No toolchain: no build, bundler, package manager, lint, or tests. To run, open `index.html` directly in a browser (no dev server needed).
- Vue 3 and Interact.js load from CDNs (unpkg/jsdelivr), so the app requires internet access.

## Architecture
- The entire app is a single self-contained `index.html` (inline CSS + JS). Vue 3 (global build, Composition API) + Interact.js for drag/gesture handling. No ES modules — new code goes inline in this same file.
- `README.md` is the product spec (in Spanish), not just docs: it defines the target mechanics — floating/swappable windows, the draggable "puntero" with corner gestures, deck/spread screens, and the admin. The current `index.html` implements SPEC 01 (`specs/01-carta-y-puntero.md`) and SPEC 02 (`specs/02-mazo.md`): a centered 8:13 card showing the top of the 78-card deck, the draggable "puntero" that returns to center on release with a live coordinates zone (plus the top card's name), and the horizontal deck gestures — swipe left: the top card exits left and the next one takes its place; swipe right: 3D flip between back and face; implement new features following those specs.
- Approved specs live in `specs/` (states: Borrador/Aprobado/Implementado). Implement them with the `/spec-impl` workflow, one branch `spec-NN-slug` per spec.

## Conventions
- Write identifiers, comments, and UI text in Spanish (e.g., `cartaRef`, `estaArrastrando`).
- Draggable/gesture targets need `touch-action: none` or mobile browsers will intercept touches as scroll.
