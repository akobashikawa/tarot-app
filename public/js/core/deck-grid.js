// Paginación y acciones de la presentación en cuadrícula de la baraja (SPEC
// 49/50): funciones puras, sin Vue y sin DOM. El grid es una proyección de
// `deck`: estas funciones solo calculan páginas, ventanas, el índice real de
// cada carta, el corte y la decisión de toque.

export const GRID_PAGE_SIZE_COMPACT = 4;
export const GRID_PAGE_SIZE_WIDE = 9;
export const GRID_WIDE_MIN_WIDTH = 601;

const normalizePageSize = (pageSize) => {
  const size = Math.trunc(Number(pageSize));
  return Number.isFinite(size) && size > 0 ? size : GRID_PAGE_SIZE_COMPACT;
};

const normalizeCardCount = (cardCount) => {
  const count = Math.trunc(Number(cardCount));
  return Number.isFinite(count) && count > 0 ? count : 0;
};

export const gridPageSizeForWidth = (width) =>
  (Number(width) >= GRID_WIDE_MIN_WIDTH
    ? GRID_PAGE_SIZE_WIDE
    : GRID_PAGE_SIZE_COMPACT);

// La baraja vacía conserva una página para que la vista tenga dónde pintar su
// estado vacío; nunca devuelve cero páginas.
export const gridPageCount = (cardCount, pageSize) =>
  Math.max(1, Math.ceil(normalizeCardCount(cardCount) / normalizePageSize(pageSize)));

export const clampGridPage = (page, cardCount, pageSize) => {
  const count = gridPageCount(cardCount, pageSize);
  const current = Math.trunc(Number(page));
  if (!Number.isFinite(current)) return 0;
  return Math.min(count - 1, Math.max(0, current));
};

// Cada entrada conserva el índice real en `deck` para poder voltear la carta
// exacta sin buscar por nombre ni por id.
export const gridPageCards = (deck, page, pageSize) => {
  if (!Array.isArray(deck) || deck.length === 0) return [];
  const size = normalizePageSize(pageSize);
  const current = clampGridPage(page, deck.length, size);
  const start = current * size;
  return deck
    .slice(start, start + size)
    .map((card, offset) => ({ card, deckIndex: start + offset }));
};

export const gridPageForIndex = (deckIndex, pageSize) => {
  const index = Math.trunc(Number(deckIndex));
  if (!Number.isFinite(index) || index <= 0) return 0;
  return Math.floor(index / normalizePageSize(pageSize));
};

// Página visible y sus adyacentes, para montar solo esas cartas y dejar el
// resto como secciones vacías que conservan la altura del scroll.
export const gridPageWindow = (page, pageCount) => {
  const count = Math.trunc(Number(pageCount));
  if (!Number.isFinite(count) || count <= 0) return [];
  const current = clampGridPage(page, count, 1);
  const from = Math.max(0, current - 1);
  const to = Math.min(count - 1, current + 1);
  return Array.from({ length: to - from + 1 }, (_, offset) => from + offset);
};

// Corte de la baraja: la carta en `index` pasa a la cima y las anteriores al fondo
// en el mismo orden. Solo reordena referencias; no muta la entrada ni toca
// propiedades de las cartas. Un índice inválido devuelve una copia sin girar.
export const cutDeckAt = (cards, index) => {
  if (!Array.isArray(cards)) return [];
  const cut = Number.isInteger(index) ? index : 0;
  if (cut <= 0 || cut >= cards.length) return [...cards];
  return [...cards.slice(cut), ...cards.slice(0, cut)];
};

// Única decisión de acción para el toque del grid (SPEC 50). `selected` y
// `faceUp` describen el estado al iniciar el toque; `doubleTap` indica que
// llegó el segundo toque dentro de la ventana. La ventana y el registro de
// toques viven en `createTapDetector`.
export const resolveGridTap = ({ selected, faceUp, doubleTap }) => {
  if (!selected) return 'select';
  if (doubleTap && faceUp) return 'expand';
  return 'flip';
};

// Recorrido circular de la carta ampliada: da la vuelta en ambos extremos,
// incluida una baraja de una sola carta.
export const wrapDeckIndex = (index, offset, length) =>
  ((index + offset) % length + length) % length;
