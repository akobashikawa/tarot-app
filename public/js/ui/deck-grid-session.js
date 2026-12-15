// Sesión de la presentación en cuadrícula (SPEC 49): página, tamaño de
// página, selección y ventana de páginas montadas. Efímera y no persistente.
//
// El mazo sigue viviendo en `deck`; aquí solo se guarda cómo se proyecta.
// Usa la reactividad de Vue del global, como el resto de `ui/`.

import {
  gridPageSizeForWidth,
  gridPageCount,
  clampGridPage,
  gridPageCards,
  gridPageForIndex,
  gridPageWindow,
} from '../core/deck-grid.js';

export const createDeckGridSession = ({
  deck,
  viewportWidth = () => globalThis.window?.innerWidth ?? 0,
}) => {
  const { ref, computed, watch } = globalThis.Vue;

  const page = ref(0);
  const pageSize = ref(gridPageSizeForWidth(viewportWidth()));
  const selectedDeckIndex = ref(null);

  const deckLength = computed(() => deck.value.length);
  const pageCount = computed(() =>
    gridPageCount(deckLength.value, pageSize.value));
  const cards = computed(() =>
    gridPageCards(deck.value, page.value, pageSize.value));
  const cardsForPage = (targetPage) =>
    gridPageCards(deck.value, targetPage, pageSize.value);
  const mountedPages = computed(() =>
    gridPageWindow(page.value, pageCount.value));

  const clampState = () => {
    page.value = clampGridPage(page.value, deckLength.value, pageSize.value);
    const selected = selectedDeckIndex.value;
    if (selected !== null &&
        (!Number.isInteger(selected) || selected < 0 || selected >= deckLength.value)) {
      selectedDeckIndex.value = null;
    }
  };

  // Si el mazo mengua mientras el grid está abierto (o al reiniciar), la
  // página y la selección no deben quedar apuntando fuera de rango.
  watch(deckLength, clampState);

  const reset = () => {
    page.value = 0;
    selectedDeckIndex.value = null;
  };

  const firstIndexOnPage = (targetPage) => {
    const index = targetPage * pageSize.value;
    return index < deckLength.value ? index : null;
  };

  const lastIndexOnPage = (targetPage) => {
    const index = Math.min(deckLength.value - 1, (targetPage + 1) * pageSize.value - 1);
    return index >= targetPage * pageSize.value ? index : null;
  };

  const goToPage = (targetPage) => {
    const next = clampGridPage(targetPage, deckLength.value, pageSize.value);
    page.value = next;
    if (selectedDeckIndex.value !== null) {
      selectedDeckIndex.value = firstIndexOnPage(next);
    }
  };

  const nextPage = () => goToPage(page.value + 1);
  const previousPage = () => goToPage(page.value - 1);

  const selectByDeckIndex = (deckIndex) => {
    if (!Number.isInteger(deckIndex) ||
        deckIndex < 0 || deckIndex >= deckLength.value) return false;
    selectedDeckIndex.value = deckIndex;
    page.value = clampGridPage(
      gridPageForIndex(deckIndex, pageSize.value),
      deckLength.value,
      pageSize.value,
    );
    return true;
  };

  // Selección lineal en orden de lectura. Sin selección previa, la primera
  // flecha hacia delante elige la primera carta de la página y la flecha
  // hacia atrás, la última. Si la selección cruza de página, la página
  // acompaña a la carta.
  const moveSelection = (offset = 1) => {
    if (deckLength.value === 0) {
      selectedDeckIndex.value = null;
      return;
    }
    const step = Math.sign(Number(offset) || 0);
    if (step === 0) return;
    if (selectedDeckIndex.value === null) {
      const selected = step > 0
        ? firstIndexOnPage(page.value)
        : lastIndexOnPage(page.value);
      selectedDeckIndex.value = selected;
      return;
    }
    const next = Math.min(
      deckLength.value - 1,
      Math.max(0, selectedDeckIndex.value + step),
    );
    selectedDeckIndex.value = next;
    page.value = clampGridPage(
      gridPageForIndex(next, pageSize.value),
      deckLength.value,
      pageSize.value,
    );
  };

  // Al cambiar el ancho, 4↔9: se conserva visible el primer índice de la
  // página actual y se recalcula la página que lo contiene.
  const setViewportWidth = (width) => {
    const nextSize = gridPageSizeForWidth(width);
    if (nextSize === pageSize.value) return;
    const firstVisible = deckLength.value > 0
      ? page.value * pageSize.value
      : 0;
    pageSize.value = nextSize;
    page.value = clampGridPage(
      gridPageForIndex(firstVisible, nextSize),
      deckLength.value,
      nextSize,
    );
    clampState();
  };

  return {
    page,
    pageSize,
    selectedDeckIndex,
    pageCount,
    cards,
    cardsForPage,
    mountedPages,
    reset,
    nextPage,
    previousPage,
    goToPage,
    selectByDeckIndex,
    moveSelection,
    setViewportWidth,
  };
};
