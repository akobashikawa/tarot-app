# AGENTS.md

## Run
- No toolchain: no build, bundler, package manager, lint, or tests. To run, open `public/index.html` directly in a browser (no dev server needed).
- Vue 3 and Interact.js load from CDNs (unpkg/jsdelivr), so the app requires internet access.

## Architecture
- The entire app is a single self-contained `public/index.html` (inline CSS + JS). Vue 3 (global build, Composition API) + Interact.js for drag/gesture handling. No ES modules — new code goes inline in this same file.
- `README.md` is the product spec (in Spanish), not just docs: it defines the target mechanics — floating/swappable windows, the draggable "puntero" with corner gestures, deck/spread screens, and the admin.
- `public/index.html` implements SPEC 01 through SPEC 16:
  - SPEC 01–04: centered 8:13 card and draggable "puntero" with cardinal/corner gestures.
  - SPEC 05–07: long-press shuffle, full-screen spreads view with map-style zoom/pan, and double-tap placement/flip.
  - SPEC 08: admin with spread list, read-only JSON, default-spread selection, and «Usar como default».
  - SPEC 09/11/12: structured decks, deck images and `public/decks/[deckId]/` resources; decks are data loaded through `validateDeck`/`parseDeck`/`registerDeck`/`loadDeck`.
  - SPEC 13: spreads are data loaded through `validateSpread`/`parseSpread`/`registerSpread`/`loadSpread`.
  - SPEC 14: the top card is draggable directly; the pointer's down gesture toggles deck faces; double-tap on the top card flips it; double-tap on the top strip opens the spreads screen.
  - SPEC 15: general admin with tabs, deck/spread selection, load by id, visibility settings, default-spread handling and localStorage persistence.
  - SPEC 16: the bottom debug bar (`.debug-bar`, `showDebugBar`) is a non-interactive single line with the gesture offset, top card and spread status.
- Deck loading (SPEC 12/15): `DEFAULT_DECK_ID = 'rws'` is loaded from `decks/rws/deck.json` over HTTP; the embedded fallback is the 52-card French deck stored as strict JSON in the `<script type="application/json" id="built-in-deck">` block. `?deck=<id>` uses a registered deck or loads `decks/<id>/deck.json` for the session; there is no discovery or manifest. An admin load failure or an invalid deck warns and keeps the previous active deck; boot failures fall through to the next fallback. Cards are objects copied when placed, and images resolve only from each card's `image` field.
- Spread loading (SPEC 13/15): `DEFAULT_SPREAD_ID = 'celtic-cross'`; the embedded `three-cards` and `celtic-cross` definitions are the boot fallback. Boot does not fetch external `spreads/<id>.json` for embedded ids; the admin's «Cargar por id» can fetch and register them for the session. `?spread=<id>` uses a registered/embedded spread or loads an external one. An admin load failure or an invalid spread warns and keeps the previous active spread; boot failures fall through to the next fallback.
- Admin (SPEC 15): a single `'admin'` screen with tabs «Mazos», «Tiradas» and «Ajustes». It opens from the bottom-right corner or the «⚙ Admin» button on the spreads screen; back returns to the origin with «← Mazo» or «← Tiradas». The last tab is session-only. Decks and spreads can be selected, previewed as JSON, activated, set as the spread default (spreads only) and loaded by id; loading registers and selects without activating. Changing deck/spread asks `window.confirm` only if cards are placed; cancelling changes nothing. «Ajustes» toggles the bottom debug bar and the top spread strip with `v-if`, shows a localStorage notice and restores defaults.
- Persistence (SPEC 15): key `tarot:settings:v1` stores only `version`, `activeDeckId`, `activeSpreadId`, `defaultSpreadId`, `showDebugBar` and `showSpreadStrip`. It does not persist game state, deck order, zoom, scroll, pointer position or the admin tab. Boot precedence is URL hook → persisted active → default (spreads) / `DEFAULT_DECK_ID` (decks) → embedded fallback. URL hooks are session-only; invalid values warn and are ignored. Admin actions write only the fields they change; restore removes the key. If localStorage is blocked or full, the app keeps working with in-memory changes and shows the notice in «Ajustes».
- Reset and confirmation (SPEC 15): every admin deck/spread change uses `restartGame(deckId, spreadId)`, an explicit route that sets the active deck, reloads the deck from its definition, empties the spread, resets pointer/faces/shuffle/taps/animations, and schedules the view fit when returning to spreads. Persistence happens only after a valid action (confirmed when cards are placed).
- Scope limit (SPEC 15): creating, copying, editing, deleting, importing or exporting decks/spreads; JSON editing; image management; and persisted custom definitions are not implemented and belong to SPEC 17.
- Current behavior: over HTTP the default active deck is `rws` (a persisted active deck takes precedence); via `file://` or if that load fails, the app falls back to the embedded French deck (52 cards, gradient back, symbol/name faces). The default active spread is the embedded `celtic-cross` (a persisted active spread takes precedence); external spread files are loaded on demand, not during boot for embedded ids. The app reads and writes the preferences described above; the old SPEC 08 in-memory fallback is superseded.
- SPEC 10 (`specs/10-refactor-identificadores-ingles.md`) renamed all code identifiers to English; comments, UI text, card/position names, deck data and asset paths stay in Spanish.
- Approved specs live in `specs/` (states: Borrador/Aprobado/Implementado). Implement them with the `/spec-impl` workflow, one branch `spec-NN-slug` per spec.

## Conventions
- Write identifiers in American English (camelCase JS, kebab-case CSS, `UPPER_SNAKE_CASE` constants, `*Ref` DOM refs, `on*` handlers, `is*` booleans); write comments and UI text in Spanish (e.g., `cardRef`, `isDragging`). Keep visible data (card/position names, deck names and descriptions, asset paths) in Spanish.
- Draggable/gesture targets need `touch-action: none` or mobile browsers will intercept touches as scroll.
