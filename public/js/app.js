// Punto de entrada de la aplicación (SPEC 45): arranque de Vue, estado de la
// partida y conexión con la vista. Lo puro vive en js/core/.
import {
  DECK_ID_PATTERN, SPREAD_ID_PATTERN, DEFAULT_DECK_ID, DEFAULT_SPREAD_ID,
  ONBOARDING_DECK_ID, ONBOARDING_SPREAD_ID, PRELOAD_DECK_IDS, PRELOAD_SPREAD_IDS,
} from './core/constants.js';
import { createSettingsStore } from './core/settings-store.js';
import { parseDeck } from './core/deck-contract.js';
import { parseSpread } from './core/spread-contract.js';
import {
  CARD_DESCRIPTION_VARIANTS, POSITION_DESCRIPTION_VARIANTS, buildDescriptionVariants,
  preferredDescriptionIndex, getAdjacentDescriptionVariant,
} from './core/descriptions.js';
import {
  orientationOf, orientationAngleOf, toggleReversed,
  createRotationTracker, isCrossedPosition, ROTATE_SNAP_MS, ROTATE_RETURN_MS,
} from './core/orientation.js';
import { formatReadingMarkdown } from './core/reading.js';
import { createTimers } from './core/timers.js';
import { createTapDetector } from './core/tap-detector.js';
import { cutDeckAt, resolveGridTap } from './core/deck-grid.js';
import { shouldShowIdleHint } from './core/idle-hint.js';
import { orderCards, resolveHiddenOrientation, shuffleCards } from './core/deck-order.js';
import { createDeckAnimation } from './ui/deck-animation.js';
import { createShuffleSession } from './ui/shuffle-session.js';
import { createOverlaysSession } from './ui/overlays-session.js';
import { createIdleHintSession } from './ui/idle-hint-session.js';
import { createDeckGridSession } from './ui/deck-grid-session.js';
import { createSpreadView } from './ui/spread-view.js';
import { COMMAND_CATALOG, createCommandTables } from './core/command-catalog.js';
import { createDescriptionCycler } from './ui/description-cycler.js';
import { DescriptionPanel } from './ui/description-panel.js';

import { sharedArtCache } from './ui/art-cache.js';
import { CardArt, CardBackArt } from './ui/components.js';
import { createDeckLoader, createSpreadLoader, copySpread } from './ui/resources.js';

const { createApp, ref, computed, onMounted, nextTick, watch, reactive } = Vue;

// Portapapeles (SPEC 27): adaptador con la API moderna y un respaldo para
// navegadores o contextos donde no está disponible. El fallback usa un
// textarea temporal y `execCommand`, que sigue funcionando en la mayoría
// de navegadores aunque esté obsoleto.
const fallbackCopyToClipboard = (text) => {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  try {
    area.focus();
    area.select();
    area.setSelectionRange(0, area.value.length);
    if (!document.execCommand('copy')) {
      throw new Error('execCommand("copy") falló');
    }
  } finally {
    document.body.removeChild(area);
  }
};

const copyTextToClipboard = async (text) => {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (err) {
      // La API puede existir pero estar denegada; se intenta el respaldo.
      console.warn('La API del portapapeles falló; se usa el respaldo.', err);
    }
  }
  fallbackCopyToClipboard(text);
};

// Guardamos la instancia de Vue para las pruebas manuales desde la
// consola del navegador.
const app = createApp({
  components: { CardArt, CardBackArt, DescriptionPanel },
  setup() {
    // Temporizadores con clave (SPEC 47): un solo dueño para poder vaciarlos
    // al reiniciar y en las pruebas.
    const timers = createTimers();
    // Caché de arte compartida (SPEC 43/48): la instancia vive en art-cache.js
    // y aquí se consume; las pruebas construyen la suya con la fábrica.
    const artCache = sharedArtCache();

    // Recursos (SPEC 09/12/13/47): una lista y un cargador por clase de
    // recurso; `getSpreadDefinition` conserva el respaldo a la primera.
    const deckResources = createDeckLoader();
    const spreadResources = createSpreadLoader();
    const availableDecks = deckResources.list;
    const availableSpreads = spreadResources.list;
    const builtInDeck = deckResources.builtIn;
    const loadDeck = deckResources.load;
    const loadSpread = spreadResources.load;
    const getSpreadDefinition = (id) => spreadResources.byId(id) ?? spreadResources.fallback();

    // Referencia al elemento DOM del puntero: el único elemento arrastrable
    const pointerRef = ref(null);

    // Referencia al elemento DOM de la carta (para medir su ancho)
    const cardRef = ref(null);

    // Referencia a la franja superior: el doble toque en ella abre la
    // pantalla de tiradas (SPEC 14); solo existe cuando está revelada
    // (SPEC 25).
    const stripRef = ref(null);

    // Contenedor de páginas del grid (SPEC 49): su scroll vertical fija la
    // página activa y la página activa lo desplaza con scroll-snap.
    const gridScrollerRef = ref(null);
    // Puntero en curso sobre una carta del grid (SPEC 49): punto de partida
    // y si dejó de ser un toque por movimiento o multitáctil.
    let gridTapPointer = null; // { id, x, y, deckIndex, isCanceled }

    // Preferencias persistentes (SPEC 15/46): el esquema y la lectura
    // tolerante viven en core/settings-store.js. `storageAvailable` refleja el
    // último resultado para avisar en «Ajustes».
    const settings = createSettingsStore();
    const initialSettings = settings.values;
    const storageAvailable = ref(settings.isAvailable());

    // Escribe solo los campos que cambian y sincroniza el aviso de almacenamiento.
    const persistSettings = (values) => {
      settings.patch(values);
      storageAvailable.value = settings.isAvailable();
    };

    // Baraja activa (SPEC 09/12): id de la baraja en uso; el estado de juego
    // y las imágenes de sus cartas y de su reverso se derivan de él
    const currentDeckId = ref(builtInDeck.id);
    // Definición de la baraja activa; si el id no existe, el primero
    const currentDeck = computed(() =>
      availableDecks.value.find((deck) => deck.id === currentDeckId.value) ?? availableDecks.value[0]);
    // Ruta de la imagen de reverso compartida por todas las cartas
    const deckBackImage = computed(() =>
      currentDeck.value.backImage
        ? `decks/${currentDeck.value.id}/img/${currentDeck.value.backImage}`
        : null);
    // Ruta de la imagen de una carta según el campo `image` de la
    // definición de la baraja; null si la carta no declara imagen (la vista
    // cae al símbolo/nombre y al degradado). No se derivan archivos ni
    // se busca por nombre: cada baraja declara sus imágenes (SPEC 12)
    const getCardImageUrl = (card) => {
      if (!card || !card.image) return null;
      return `decks/${currentDeck.value.id}/img/${card.image}`;
    };
    // Ruta de la miniatura declarada en `thumbnail` (SPEC 44); sin miniatura
    // el arte final hace de marcador. Igual que `image`, no se derivan
    // nombres de archivo
    const getCardThumbnailUrl = (card) => {
      if (!card) return null;
      if (card.thumbnail) return `decks/${currentDeck.value.id}/img/${card.thumbnail}`;
      return getCardImageUrl(card);
    };
    
    // Posición del puntero como desplazamiento desde el centro de la pantalla.
    // El origen (0, 0) es su posición de reposo.
    const pointerX = ref(0); // px, eje horizontal (positivo hacia la derecha)
    const pointerY = ref(0); // px, eje vertical (positivo hacia abajo)
    
    // Estado visual
    const isDragging = ref(false);
    // Origen del arrastre en curso (SPEC 14): 'pointer' | 'card' | null.
    // El puntero solo se desplaza cuando el origen es el puntero
    const dragSource = ref(null);

    // Coordenadas para la barra de debug, en píxeles y sin decimales
    const coordinateX = computed(() => Math.round(pointerX.value));
    const coordinateY = computed(() => Math.round(pointerY.value));

    // Desplazamiento visible del puntero (SPEC 14): solo se mueve cuando
    // el gesto nace en el puntero; al arrastrar la carta se queda en
    // reposo, mientras la barra de debug sigue mostrando el gesto
    const pointerOffsetX = computed(() => dragSource.value === 'pointer' ? pointerX.value : 0);
    const pointerOffsetY = computed(() => dragSource.value === 'pointer' ? pointerY.value : 0);

    // Baraja en juego: copia de las cartas de la baraja activa con su orientación
    // de ejecución (SPEC 26/29). La cima es deck[0]; avanzar mueve la cima
    // al fondo (ciclo infinito). Barajar reordena esta copia y conserva
    // `faceUp`; la inversión se resuelve aparte al barajar. Nunca toca la
    // definición de currentDeck
    const buildDeck = (deckDefinition) =>
      (deckDefinition?.cards ?? []).map((card, index) => ({
        ...card,
        faceUp: false,
        reversed: false,
        deckIndex: index,
      }));
    const deck = ref(buildDeck(currentDeck.value));
    // Presentación en cuadrícula (SPEC 49/50): sesión efímera sobre el mismo
    // `deck`; posee página, tamaño, selección, carta ampliada y ventana de
    // páginas montadas.
    const gridSession = createDeckGridSession({
      deck,
      viewportWidth: () => window.innerWidth,
    });
    const {
      page: gridPage,
      pageSize: gridPageSize,
      selectedDeckIndex: gridSelectedDeckIndex,
      expandedDeckIndex: gridExpandedDeckIndex,
      pageCount: gridPageCount,
      cards: gridCards,
      cardsForPage: gridCardsForPage,
      mountedPages: gridMountedPages,
      reset: resetDeckGrid,
      nextPage: gridNextPage,
      previousPage: gridPreviousPage,
      goToPage: gridGoToPage,
      selectByDeckIndex: gridSelectCard,
      moveSelection: moveGridSelection,
      expandSelectedCard: gridExpandSelectedCard,
      collapseExpanded: gridCollapseExpanded,
      moveExpanded: gridMoveExpanded,
      setViewportWidth: setGridViewportWidth,
    } = gridSession;
    // Carta ampliada (SPEC 50): la vista lee esta carta o su dorso; la
    // selección y la página siguen viviendo en la sesión del grid.
    const gridExpandedCard = computed(() =>
      gridExpandedDeckIndex.value === null
        ? null
        : deck.value[gridExpandedDeckIndex.value] ?? null);
    // El corte solo tiene sentido con una carta seleccionada que no sea ya
    // la cima y con más de una carta en la baraja (SPEC 50).
    const canCutGrid = computed(() =>
      gridSelectedDeckIndex.value !== null &&
      gridSelectedDeckIndex.value > 0 &&
      deck.value.length > 1);
    // Carta en la cima de la baraja (objeto carta); null con la baraja vacía
    const topCard = computed(() => deck.value[0] ?? null);
    // Carta siguiente, la que asoma debajo de la cima; null si no hay
    const nextCard = computed(() => deck.value[1] ?? null);
    // Carta del fondo, la que entra al arrastrar a la derecha (SPEC 26)
    const bottomCard = computed(() => deck.value[deck.value.length - 1] ?? null);

    // Orientación por carta (SPEC 26): el doble toque voltea la cima y
    // cada navegación conserva la orientación de cada carta.
    const flipTopCard = () => {
      if (deck.value[0]) deck.value[0].faceUp = !deck.value[0].faceUp;
    };
    const sendTopToBottom = () => {
      if (deck.value.length) deck.value.push(deck.value.shift());
    };
    const bringBottomToTop = () => {
      if (deck.value.length) deck.value.unshift(deck.value.pop());
    };
    // El giro de página alterna `faceUp` pero conserva `reversed`: es un
    // giro sobre el eje vertical y no cambia la verticalidad de la cara
    // (SPEC 26/29).
    const turnDeckOver = () => {
      deck.value.reverse();
      deck.value.forEach((card) => { card.faceUp = !card.faceUp; });
    };
    // Volteo desde la cuadrícula (SPEC 49): solo alterna `faceUp` de la
    // carta real de la baraja, igual que la cima; el doble toque pasa su índice
    // y el teclado usa la selección.
    const flipGridCard = (payload) => {
      const index = payload?.deckIndex ?? gridSelectedDeckIndex.value;
      if (!Number.isInteger(index)) return;
      const card = deck.value[index];
      if (card) card.faceUp = !card.faceUp;
    };
    // Carta ampliada (SPEC 50): se abre solo desde la seleccionada boca
    // arriba; al cerrar se conservan página y selección.
    const openExpandedCard = () => {
      if (activeScreen.value !== 'deckGrid') return false;
      if (!gridExpandSelectedCard()) return false;
      // La descripción arranca oculta (SPEC 50): mismo estado de overlays.
      hideOverlays();
      return true;
    };
    const collapseExpandedCard = () => {
      clearPendingGridTap();
      gridCollapseExpanded();
    };
    const moveExpandedCard = (offset) => {
      if (activeScreen.value !== 'deckGrid') return false;
      if (gridExpandedDeckIndex.value === null) return false;
      return gridMoveExpanded(offset);
    };
    // Corte en la carta seleccionada (SPEC 50): rotación pura de `deck`, sin
    // tocar la tirada ni el historial. La selección pasa a 0 y la página a 0;
    // si estaba ampliada, sigue ampliada sobre la misma carta.
    const cutDeckAtSelected = () => {
      const index = gridSelectedDeckIndex.value;
      if (index === null || index <= 0 || deck.value.length <= 1) return;
      clearPendingGridTap();
      deck.value = cutDeckAt(deck.value, index);
      gridSelectCard(0);
      nextTick(() => {
        if (activeScreen.value === 'deckGrid') scrollGridToPage(0);
      });
    };
    // El botón «Cortar» entra por el mismo punto que la tecla K.
    const runCutDeck = () => dispatch('cutDeckAtSelected');

    // Orientación manual (SPEC 40): el comando solo alterna `reversed` y
    // confirma con un pulso de borde, también cuando la carta está boca
    // abajo y la rotación no se ve. `token` remonta el pulso (como
    // `shuffleEpoch` en SPEC 39) y `scope` dice dónde dibujarlo.
    const orientationPulse = ref(null); // { token, scope, position } | null
    let orientationToken = 0;
    const pulseOrientation = ({ scope, position = null }) => {
      orientationPulse.value = { token: ++orientationToken, scope, position };
    };
    const toggleCardOrientation = (card, target) => {
      if (!toggleReversed(card)) return false; // sin carta o sin cambio
      pulseOrientation(target);
      return true;
    };

    // Vista previa del gesto (SPEC 40): solo existe mientras el gesto está
    // bloqueado. `settleMs` lo consume la cara por CSS
    // (`--orientation-settle`) al asentarse o volver.
    const orientationPreview = ref(null); // { scope, position, angle, settleMs } | null
    const clearOrientationPreview = () => {
      timers.stop('orientation-preview');
      orientationPreview.value = null;
    };
    const setOrientationPreview = ({ scope, position = null, angle, settleMs = 0 }) => {
      timers.stop('orientation-preview');
      orientationPreview.value = { scope, position, angle, settleMs };
    };
    const scheduleOrientationPreviewClear = (ms) => {
      // Margen para que la transición termine antes de limpiar la vista previa.
      timers.after('orientation-preview', ms + 40, () => {
        orientationPreview.value = null;
      });
    };
    // La cara conserva su pre-rotación de SPEC 29 y suma el ángulo del
    // gesto; en reposo devuelve null y manda la clase `.is-reversed`.
    const previewFaceStyle = (scope, position = null) => {
      const preview = orientationPreview.value;
      if (!preview || preview.scope !== scope) return null;
      if (scope === 'position' && preview.position !== position) return null;
      return {
        transform: `rotateY(180deg) rotate(${preview.angle}deg)`,
        '--orientation-settle': `${preview.settleMs}ms`,
      };
    };

    // Ranura unica de intencion del teclado (SPEC 31): el ultimo comando
    // encolable que llego con la baraja animando. No es reactiva.
    let queuedIntent = null;

    // Visibilidad de las franjas (SPEC 15): la plantilla la aplica en el
    // paso de ajustes; aquí solo se restaura el valor persistido.
    const showDebugBar = ref(initialSettings.showDebugBar);
    const showSpreadStrip = ref(initialSettings.showSpreadStrip);
    const showCardDescription = ref(initialSettings.showCardDescription);
    const showPositionDescription = ref(initialSettings.showPositionDescription);
    // Cartas invertidas (SPEC 29): preferencia del próximo barajado.
    // Apagada por defecto; no transforma cartas por sí sola.
    const reversedCards = ref(initialSettings.reversedCards);

    // Baraja lista para tirar (SPEC 58): construir, barajar y resolver la
    // orientación de las ocultas, todo en un solo lugar. La usan
    // `resetReading` y `activateDeck` —el arranque de la baraja reconstruye
    // directamente, sin pasar por `resetReading`—. Sin ritual: los anillos
    // pertenecen al gesto (SPEC 39), no al arranque; la orientación solo
    // se escribe al barajar (SPEC 29).
    const buildShuffledDeck = () => {
      const cards = buildDeck(currentDeck.value);
      shuffleCards(cards);
      resolveHiddenOrientation(cards, { reversedCards: reversedCards.value });
      return cards;
    };
    // Sesión de barajado (SPEC 39/47): carga de 2 s, tick de 1 s, salida
    // visual y barajado protegido. El puntero y la tecla B comparten gesto.
    const shuffleSession = createShuffleSession({
      deck,
      reversedCards,
      timers,
      isDragging,
      onChargeComplete: () => {
        // Un toque largo deja de ser un toque: que no alterne los overlays.
        if (deckTapPointer) deckTapPointer.isCanceled = true;
        clearPendingDeckTap();
      },
    });

    const {
      phase: shufflePhase,
      epoch: shuffleEpoch,
      isShuffleLeaving,
      isShuffling,
      isKeyboardHeld: isKeyboardShuffleHeld,
      begin: beginShuffleGesture,
      stop: stopShuffleGesture,
      halt: haltShuffle,
      exit: exitShuffling,
      cancelCharge: cancelShuffleCharge,
      startKeyboard: startKeyboardShuffle,
      stopKeyboard: stopKeyboardShuffle,
      clearKeyboardHold: clearKeyboardShuffleHold,
      reset: resetShuffle,
    } = shuffleSession;

    // Sesión de overlays (SPEC 23/25/30/47): enfoque, pestillo de revelado y
    // aviso de estado.
    const overlaysSession = createOverlaysSession({
      get activeScreen() { return activeScreen; },
      showSpreadStrip,
    });

    const {
      overlaysHidden,
      overlayStatus,
      spreadStripRevealed,
      overlaysAreHidden,
      spreadStripVisible: showSpreadStripVisible,
      toggle: toggleOverlays,
      show: showOverlays,
      hide: hideOverlays,
      revealOnPlacement: revealSpreadOnPlacement,
    } = overlaysSession;

    // Sesión de la pista de inactividad (SPEC 57): la cuenta atrás de 6 s,
    // el estado `inviting` y la marca de gesto aprendido. La regla de
    // cuándo verse es pura (core/idle-hint.js) y la evalúa `showIdleHint`.
    const {
      isInviting: isIdleInviting,
      hintLearned: isIdleHintLearned,
      notifyActivity: notifyIdleActivity,
      markLearned: markIdleHintLearned,
      reset: resetIdleHint,
    } = createIdleHintSession({ timers });

    // Tirada activa (SPEC 08/15/20): el arranque la reemplaza por la
    // persistida o por el respaldo; antes de arrancar se parte de la
    // tirada por defecto del producto.
    const spread = ref(copySpread(getSpreadDefinition(DEFAULT_SPREAD_ID)));

    // Tiradas del administrador (SPEC 08/15): lista de definiciones y
    // fila seleccionada para la vista JSON. La selección no cambia nada
    // por sí sola: «Usar esta tirada» la activa.
    const spreads = availableSpreads;
    const selectedSpreadId = ref(spread.value.id);
    const selectedSpread = computed(() => getSpreadDefinition(selectedSpreadId.value));
    // JSON de la DEFINICIÓN, no de la tirada activa: no incluye cartas
    const selectedSpreadJson = computed(() =>
      JSON.stringify(selectedSpread.value, null, 2));
    const selectSpread = (id) => {
      selectedSpreadId.value = id;
      adminError.value = '';
    };
    // La posición activa es la primera sin carta (recibe la próxima
    // carta de la baraja); null cuando la tirada está completa
    const activePosition = computed(() =>
      spread.value.positions.find((position) => position.card === null) ?? null);

    // Cartas colocadas (SPEC 15/27/46): un solo predicado para el botón de
    // copiar y para las confirmaciones del administrador y del reinicio.
    const placedCardCount = computed(() =>
      spread.value.positions.filter((position) => position.card).length);
    const hasPlacedCards = computed(() => placedCardCount.value > 0);

    // Copia de la lectura (SPEC 27): estado efímero del botón y acción
    // explícita. No se persiste nada; el único destino es el portapapeles.
    const copyStatus = ref('');
    const setCopyStatus = (message) => {
      copyStatus.value = message;
      timers.after('copy-status', 2400, () => { copyStatus.value = ''; });
    };
    const copyButtonHint = computed(() =>
      placedCardCount.value === 0
        ? 'Coloca al menos una carta para copiar la lectura'
        : 'Copiar la lectura en Markdown');
    const copyReadingMarkdown = async () => {
      if (placedCardCount.value === 0) return;
      // El Markdown se construye de forma síncrona, antes de cualquier
      // await, para conservar la activación del usuario del clic.
      const markdown = formatReadingMarkdown({
        deck: currentDeck.value,
        spread: spread.value,
        at: new Date(),
      });
      try {
        await copyTextToClipboard(markdown);
        setCopyStatus('✓ Copiado');
      } catch (err) {
        console.warn('No se pudo copiar la lectura.', err);
        setCopyStatus('No se pudo copiar');
      }
    };

    // Estado de la tirada para la barra de debug: [1: —, 2: EL LOCO, 3: —],
    // con guión largo para el hueco aún sin carta
    const spreadStatus = computed(() =>
      `[${spread.value.positions
            .map((position, index) => `${index + 1}: ${position.card ? position.card.name : '—'}`)
            .join(', ')}]`);

    // Línea única de la barra de debug: desplazamiento, cima, estado de la
    // tirada y último comando de teclado (SPEC 31), con guión largo cuando
    // la baraja está vacía
    const lastCommand = ref('');
    const debugLine = computed(() =>
      `(${coordinateX.value}, ${coordinateY.value}) · ` +
      `${topCard.value?.name ?? '—'} · ${spreadStatus.value}` +
      (lastCommand.value ? ` · ⌨ ${lastCommand.value}` : ''));

    // Franja superior adaptable (SPEC 08): tres posiciones conservan la
    // franja de siempre, con etiquetas; más de tres se escalan a un
    // recuadro fijo (máximo 80vw por 18dvh), con números y sin las
    // etiquetas, que a ese tamaño dejarían de ser legibles
    const isStripCompact = computed(() => spread.value.positions.length > 3);

    // Límites de la tirada en anchos de hueco para la franja compacta.
    // El hueco sigue vertical (media carta de ancho y media de alto);
    // una posición girada aporta además media altura de carta en
    // horizontal y media anchura en vertical, porque su hueco vacío y
    // su carta se dibujan acostados
    const stripBounds = computed(() => {
      const cardHeightRatio = 13 / 8; // alto de la carta en anchos de hueco
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const position of spread.value.positions) {
        const isRotated = isCrossedPosition(position);
        const halfWidth = isRotated ? cardHeightRatio / 2 : 0.5;
        const halfHeight = isRotated ? 0.5 : cardHeightRatio / 2;
        minX = Math.min(minX, position.location.x - halfWidth);
        maxX = Math.max(maxX, position.location.x + halfWidth);
        minY = Math.min(minY, position.location.y - halfHeight);
        maxY = Math.max(maxY, position.location.y + halfHeight);
      }
      return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
    });

    // Estilo del lienzo de la franja en modo compacto: la unidad
    // (--slot-width) se calcula para que el recuadro de la tirada no
    // supere 80vw ni 18dvh; en la franja normal no se aplica nada y
    // conserva las medidas de SPEC 03/06
    const stripViewStyle = computed(() => {
      if (!isStripCompact.value) return {};
      const bounds = stripBounds.value;
      return {
        '--slot-width': `min(calc(80vw * ${(1 / bounds.width).toFixed(6)}), calc(18dvh * ${(1 / bounds.height).toFixed(6)}))`,
        '--slot-height': 'calc(var(--slot-width) * 13 / 8)',
        width: `calc(var(--slot-width) * ${bounds.width.toFixed(4)})`,
        height: `calc(var(--slot-width) * ${bounds.height.toFixed(4)})`,
      };
    });

    // Posición de cada hueco en la franja: la de tres cartas conserva
    // su maquetación (centro horizontal y alto desde arriba); la
    // compacta reparte los centros dentro del recuadro de límites, con
    // el borde superior de cada hueco descontado de su ubicación
    const stripSlotStyle = (position) => {
      if (!isStripCompact.value) {
        return {
          left: `calc(50% + (${position.location.x} * var(--slot-width)))`,
          top: `calc(0px + (${position.location.y} * var(--slot-width)))`,
        };
      }
      const bounds = stripBounds.value;
      return {
        left: `${((position.location.x - bounds.minX) / bounds.width) * 100}%`,
        top: `${((position.location.y - 13 / 16 - bounds.minY) / bounds.height) * 100}%`,
      };
    };

    // Pantalla activa (SPEC 06/08/15/41): pila de pantallas. La cima es
    // la visible y el frame anterior da la etiqueta de volver. La del
    // baraja es la inicial y la principal; la de tiradas la cubre, el
    // administrador se apila encima y la ayuda se apila sobre
    // cualquiera. El estado es efímero: no se persiste.
    const screenStack = ref(['deck']); // 'deck' | 'deckGrid' | 'spreads' | 'admin' | 'help'
    const activeScreen = computed(() => screenStack.value[screenStack.value.length - 1]);
    const previousScreen = computed(() => screenStack.value[screenStack.value.length - 2] ?? null);

    const pushScreen = (id) => {
      if (activeScreen.value === id) return;
      screenStack.value = [...screenStack.value, id];
    };

    const popScreen = () => {
      if (screenStack.value.length > 1) {
        screenStack.value = screenStack.value.slice(0, -1);
      }
    };

    // Volver a una pantalla que puede estar ya debajo: pop si es la
    // anterior, replace si no. Así la pila no crece al repetir.
    const replaceScreen = (id) => {
      popScreen();
      pushScreen(id);
    };

    // El foco no debe quedarse en un control que se oculta: si no, los
    // atajos de teclado se ignoran al volver a la pantalla anterior.
    const blurActiveElement = () => {
      const active = document.activeElement;
      if (active && active !== document.body && typeof active.blur === 'function') active.blur();
    };

    const closeScreen = () => {
      blurActiveElement();
      popScreen();
    };

    // Etiqueta del botón de volver según la pantalla de origen (SPEC 41)
    const backLabel = computed(() => ({
      deck: '← Baraja',
      deckGrid: '← Cuadrícula',
      spreads: '← Tiradas',
      admin: '← Admin',
      help: '← Ayuda',
    }[previousScreen.value] ?? '← Volver'));

    // Título de la ayuda: recibe el foco al entrar para que lectores de
    // pantalla anuncien la pantalla nueva (SPEC 41).
    const helpTitleRef = ref(null);
    // Título del administrador: mismo patrón de foco al entrar (SPEC 51).
    const adminTitleRef = ref(null);

    // Administrador general (SPEC 15): pestaña activa. La pestaña se
    // recuerda solo durante la sesión; el botón de volver regresa a la
    // pantalla desde la que se abrió.
    const adminTab = ref('decks'); // 'decks' | 'spreads' | 'settings'

    // Filas del administrador (SPEC 15): la de la baraja y la de la tirada
    // que se muestran en el JSON. Al abrir se selecciona el recurso
    // activo; cambiar de pestaña conserva ambas selecciones.
    const selectedDeckId = ref(null);
    const selectedDeck = computed(() =>
      availableDecks.value.find((deck) => deck.id === selectedDeckId.value) ?? currentDeck.value);
    const selectedDeckJson = computed(() => JSON.stringify(selectedDeck.value, null, 2));
    const deckIdInput = ref('');
    const spreadIdInput = ref('');
    const adminError = ref('');
    const isLoadingResource = ref(false);

    const openAdmin = (tab = null) => {
      if (activeScreen.value !== 'admin') {
        selectedDeckId.value = currentDeckId.value;
        selectedSpreadId.value = spread.value.id;
        deckIdInput.value = '';
        spreadIdInput.value = '';
        adminError.value = '';
      }
      if (tab) adminTab.value = tab;
      pushScreen('admin');
    };

    // Ayuda (SPEC 41): pantalla hermana del administrador. Se abre con
    // ?/F1 desde cualquier pantalla y vuelve al origen exacto. Un toque
    // pendiente de la pantalla de origen no debe dispararse al volver.
    // El foco que tenía la pantalla de origen se restaura al cerrar.
    let helpReturnFocus = null;
    const openHelp = () => {
      const active = document.activeElement;
      helpReturnFocus = active && active !== document.body ? active : null;
      clearPendingDeckTap();
      clearPendingTap();
      clearPendingGridTap();
      pushScreen('help');
    };

    const closeHelp = () => {
      clearPendingDeckTap();
      clearPendingTap();
      clearPendingGridTap();
      closeScreen();
      const target = helpReturnFocus;
      helpReturnFocus = null;
      if (target && target.isConnected) nextTick(() => target.focus());
    };

    // Reinicio desde la ayuda (SPEC 42): solo navega si el usuario
    // confirmó. Si cancela, la ayuda sigue abierta y el foco no cambia.
    // Al reiniciar no se devuelve el foco al origen: puede ocultarse.
    const resetFromHelp = () => {
      if (!resetGame()) return;
      helpReturnFocus = null;
      screenStack.value = ['deck'];
    };

    // Orden de fábrica desde la ayuda (SPEC 58): ordena solo las cartas
    // que quedan en la baraja, sin confirmación —la tirada guarda copias y
    // nada colocado se pierde— y sin navegar: la ayuda sigue abierta y el
    // efecto se ve al volver. Higiene de la cuadrícula igual que
    // «Cortar» (SPEC 50): selección a la cima, página 0 y scroll arriba;
    // la carta ampliada sigue ampliada sobre la misma carta.
    const orderFromHelp = () => {
      clearPendingGridTap();
      deck.value = orderCards(deck.value);
      gridSelectCard(0);
      nextTick(() => {
        if (activeScreen.value === 'deckGrid') scrollGridToPage(0);
      });
    };

    const switchAdminTab = (tab) => {
      adminTab.value = tab;
      adminError.value = '';
    };

    // Sesión de la vista de tiradas (SPEC 06/47): zoom, pan, pellizco y
    // ajuste. Los slots, los toques y el tracker de giro se declaran más
    // abajo; la sesión los resuelve al ejecutar un gesto.
    const spreadView = createSpreadView({
      spread,
      activeScreen,
      toggleOverlays,
      get findSlotAt() { return findSlotAt; },
      get registerTap() { return registerTap; },
      get clearPendingTap() { return clearPendingTap; },
      get rotationTracker() { return spreadRotationTracker; },
      viewportWidth: () => window.innerWidth,
      viewportHeight: () => window.innerHeight,
    });

    const {
      zoom, pan, canvasRef, onWheel, onPointerDown, onPointerMove, onPointerUp,
      scheduleFitView, setPan, reset: resetView, rebasePinch, cancelPinch,
    } = spreadView;

    // Doble toque en la pantalla de tiradas (SPEC 07): lo resuelve
    // `spreadTaps` (SPEC 47); aquí solo queda el limpiador idempotente.
    const clearPendingTap = () => spreadTaps.cancel();

    // Posición actualmente seleccionada (al frente). Un toque simple la
    // activa; al tocar de nuevo la desactiva. El doble toque, tras su
    // acción, también la activa para que la carta quede visible cuando
    // tiene otra encima (SPEC 08: CORAZON/CRUZ).
    const selectedPosition = ref(null);

    // Historial efímero de posiciones colocadas, en orden (SPEC 26).
    // Arriba coloca; abajo devuelve la última. Es reactivo para que la
    // vista previa del gesto abajo siga colocaciones y devoluciones.
    const placementHistory = reactive([]);

    // Lectura sin empezar (SPEC 57): sin cartas colocadas, sin cartas boca
    // arriba y sin historial de colocaciones. No mira el orden ni las
    // invertidas: barajar u ordenar no es empezar una lectura (SPEC 58
    // reutiliza este predicado para la confirmación del reinicio).
    const hasFreshReading = computed(() =>
      !hasPlacedCards.value &&
      placementHistory.length === 0 &&
      !deck.value.some((card) => card.faceUp));
    const returnLastPlaced = () => {
      while (placementHistory.length) {
        const position = placementHistory.pop();
        if (!position || !position.card) continue;
        const card = { ...position.card };
        position.card = null;
        return card;
      }
      return null;
    };
    // La carta más reciente enviada a la tirada que siga colocada: es la
    // que devolvería el gesto abajo (LIFO). Si esa posición ya se vació,
    // se salta a la anterior, igual que `returnLastPlaced`.
    const lastPlacedCard = computed(() => {
      for (let index = placementHistory.length - 1; index >= 0; index--) {
        const card = placementHistory[index]?.card;
        if (card) return card;
      }
      return null;
    });

    // Acción del doble toque sobre la posición tocada: en vacío coloca
    // la cima de la baraja y en ocupado voltea la carta
    const applyDoubleTap = (position) => {
      // Posición ocupada: alterna dorso ↔ cara; el giro 3D del
      // contenedor (Paso 1) anima el volteo (~0.5 s). La orientación
      // queda guardada en la copia colocada, no en la baraja
      if (position.card) {
        position.card.faceUp = !position.card.faceUp;
        return;
      }
      // Posición vacía: la cima de la baraja se coloca tal cual se estaba
      // viendo (cara si estaba boca arriba, dorso si no); con la baraja
      // vacía no hay carta que colocar
      if (deck.value.length === 0) return;
      // Copia de la carta: colocarla y voltearla no mutan la definición
      // de la baraja, solo la copia que vive en la tirada (SPEC 12/26)
      position.card = { ...deck.value.shift() };
      placementHistory.push(position);
    };

    // Detector de toques de la tirada (SPEC 07/47): un toque simple alterna
    // la selección tras la ventana; el doble coloca o voltea al instante.
    // `wasSelected` se captura al registrar para decidir el simple, y tocar
    // otra posición desactiva la selección anterior de inmediato.
    const spreadTaps = createTapDetector({
      timers,
      key: 'spread-tap',
      onSingle: (position, context) => {
        selectedPosition.value = context?.wasSelected ? null : position;
      },
      onDouble: (position) => {
        applyDoubleTap(position);
        selectedPosition.value = position;
      },
      onOther: () => {
        selectedPosition.value = null;
      },
    });

    // Registra un toque válido: el detector decide simple o doble.
    const registerTap = (slot) => {
      const position = spread.value.positions[Number(slot.dataset.index)];
      if (!position) return;
      spreadTaps.register(position, { wasSelected: selectedPosition.value === position });
    };

    // Resuelve qué posición recibe el toque cuando dos huecos se
    // solapan (CORAZON y CRUZ en la cruz celta, SPEC 08). Cada posición
    // participa con su caja visible —el contorno acostado o la carta— y
    // con su etiqueta; si dos se solapan gana la que pinta encima (la
    // última en el DOM). Así el centro y la banda horizontal son CRUZ,
    // mientras que los extremos descubiertos y la etiqueta de CORAZON
    // son CORAZON.
    const findSlotAt = (x, y) => {
      const canvas = canvasRef.value;
      if (!canvas) return null;
      const isInside = (rect) => x >= rect.left && x <= rect.right &&
                            y >= rect.top && y <= rect.bottom;
      const candidates = [];
      for (const slot of canvas.querySelectorAll('.slot')) {
        const index = Number(slot.dataset.index);
        const position = spread.value.positions[index];
        if (!position) continue;
        const box = slot.getBoundingClientRect();
        const label = slot.querySelector('.label');
        const isOverLabel = label ? isInside(label.getBoundingClientRect()) : false;
        const isRotated = isCrossedPosition(position);
        let isOverCard = false;
        if (position.card) {
          // Ocupada: la carta acostada ocupa su caja rotada; una
          // vertical ocupa el hueco entero (incluido el borde)
          if (isRotated) {
            const card = slot.querySelector('.rotated-card');
            isOverCard = card ? isInside(card.getBoundingClientRect()) : false;
          } else {
            isOverCard = isInside(box);
          }
        } else if (isRotated) {
          // Vacía y girada: solo cuenta su contorno acostado, no la
          // caja vertical que ya no se ve
          const centerX = box.left + box.width / 2;
          const centerY = box.top + box.height / 2;
          isOverCard = x >= centerX - box.height / 2 && x <= centerX + box.height / 2 &&
                    y >= centerY - box.width / 2 && y <= centerY + box.width / 2;
        } else {
          isOverCard = isInside(box);
        }
        if (!isOverCard && !isOverLabel) continue;
        candidates.push({ slot, index });
      }
      if (candidates.length === 0) return null;
      // La que pinta encima es la última en el DOM
      candidates.sort((first, second) => second.index - first.index);
      return candidates[0].slot;
    };

    // Scroll del grid (SPEC 49): una página mide el alto visible del
    // contenedor; el scroll mueve la página y la página desplaza el scroll.
    const scrollGridToPage = (pageIndex) => {
      const scroller = gridScrollerRef.value;
      if (!scroller || !scroller.clientHeight) return;
      const top = pageIndex * scroller.clientHeight;
      if (Math.abs(scroller.scrollTop - top) < 1) return;
      scroller.scrollTop = top;
    };

    const onGridScroll = () => {
      if (activeScreen.value !== 'deckGrid') return;
      const scroller = gridScrollerRef.value;
      if (!scroller || !scroller.clientHeight) return;
      const nextPage = Math.round(scroller.scrollTop / scroller.clientHeight);
      if (nextPage !== gridPage.value) gridGoToPage(nextPage);
    };

    // Higiene de pantalla (SPEC 07/32/40/47): un solo watcher cancela lo
    // efímero que no debe cruzar de pantalla (toques, giros y vista previa),
    // saca el foco de la pantalla que se oculta y prepara la nueva (ajuste de
    // la tirada y foco del título de la ayuda). `flush: 'post'` garantiza que
    // el DOM de la pantalla nueva ya existe cuando se limpia el foco.
    watch(activeScreen, (screen) => {
      // La pista de inactividad no cruza de pantalla (SPEC 57): cualquier
      // cambio cuenta como actividad, la apaga y rearma la cuenta.
      notifyIdleActivity();
      // Un toque que cruza de pantalla no forma doble toque.
      clearPendingTap();
      clearPendingDeckTap();
      clearPendingGridTap();
      gridTapPointer = null;
      // El giro de dos dedos no se commitea fuera de su pantalla.
      deckRotationTracker.reset();
      spreadRotationTracker.reset();
      clearOrientationPreview();
      // El foco no se queda en un botón de una pantalla que se oculta: si no,
      // Enter/Espacio se cederían a un botón invisible y los atajos dejarían
      // de responder (SPEC 32).
      const focused = document.activeElement;
      if (focused && focused !== document.body) {
        if ((screen !== 'spreads' && focused.closest?.('.spreads-screen')) ||
            (screen !== 'deckGrid' && focused.closest?.('.deck-grid-screen')) ||
            (screen !== 'admin' && focused.closest?.('.admin-screen')) ||
            (screen !== 'help' && focused.closest?.('.help-screen'))) {
          focused.blur();
        }
      }
      if (screen === 'spreads') scheduleFitView();
      if (screen === 'deckGrid') {
        nextTick(() => {
          if (activeScreen.value === 'deckGrid') scrollGridToPage(gridPage.value);
        });
      }
      if (screen === 'help') nextTick(() => helpTitleRef.value?.focus());
      if (screen === 'admin') {
        nextTick(() => {
          if (activeScreen.value !== 'admin') return;
          // Al cerrar la ayuda hacia el administrador, `closeHelp` devuelve
          // antes el foco al control de origen; no se pisa con el título.
          const focused = document.activeElement;
          if (focused && focused !== document.body && focused.closest?.('.admin-screen')) return;
          adminTitleRef.value?.focus();
        });
      }
    }, { flush: 'post' });

    // La página puede cambiar por teclado, selección o resize: el scroller
    // acompaña con snap. Al cambiar por scroll manual, ya está en su sitio.
    watch(gridPage, (nextPage) => {
      if (activeScreen.value !== 'deckGrid') return;
      nextTick(() => {
        if (activeScreen.value === 'deckGrid') scrollGridToPage(nextPage);
      });
    }, { flush: 'post' });

    // Si la tirada cambia con la pantalla visible, el ajuste se hace
    // después de que el DOM pinte los huecos nuevos (flush 'post'):
    // así se mide la tirada nueva y no la anterior; con el
    // administrador o la baraja delante queda pendiente para la entrada
    watch(spread, () => {
      if (activeScreen.value === 'spreads') scheduleFitView();
    }, { flush: 'post' });

    // Sesión de animación de la baraja (SPEC 26/47): salida, entrada y giro.
    // Las dependencias son getters perezosos porque `direction` o `cardWidth`
    // se declaran más abajo; la sesión solo las lee al pintar o al ejecutar
    // un gesto.
    const deckAnimation = createDeckAnimation({
      get deck() { return deck; },
      get topCard() { return topCard; },
      get nextCard() { return nextCard; },
      get lastPlacedCard() { return lastPlacedCard; },
      get isDragging() { return isDragging; },
      get isShuffling() { return isShuffling; },
      get pointerX() { return pointerX; },
      get pointerY() { return pointerY; },
      get direction() { return direction; },
      get cardWidth() { return cardWidth; },
      get cardHeight() { return cardHeight; },
      get gestureCommand() { return gestureCommand; },
      get turnDeckOver() { return turnDeckOver; },
      timers,
      cardRef,
      viewportWidth: () => window.innerWidth,
    });

    const {
      noTransition, isExiting, isIncoming, isTurningDeck, stackNoTransition,
      outgoingCard, viewportHeight, flipAngle, slideX, slideY, underCard,
      previewingIncoming, incomingPreviewX, incomingClipped, previewingReturn,
      incomingReturnY, stackTransform, startExit, startIncoming,
      turn: turnDeck, onTransitionEnd, reset: resetAnimation,
    } = deckAnimation;

    // Carta cuya descripción inferior debe mostrarse, o null (SPEC 17).
    // En tiradas exige carta boca arriba; en la baraja usa el faceUp de la
    // propia carta y no flipAngle, y durante la salida mantiene la carta
    // saliente. No se persigue el ciclo del barajado.
    const cardDescriptionCard = computed(() => {
      if (!showCardDescription.value) return null;
      if (activeScreen.value === 'admin' || activeScreen.value === 'help') return null;

      // Carta ampliada (SPEC 50): reutiliza el panel global; solo muestra
      // descripción si la carta está boca arriba. Las boca abajo quedan sin
      // descripción y el canvas/fuera de la ampliada no tiene texto propio.
      if (activeScreen.value === 'deckGrid') {
        const expanded = gridExpandedCard.value;
        return expanded?.faceUp ? expanded : null;
      }

      // En la baraja, la descripción de la cima acompaña al revelado de la
      // franja (SPEC 25): sin revelado, la pantalla queda limpia. En la
      // tirada no se aplica: las descripciones conservan su regla.
      if (activeScreen.value === 'deck' && !spreadStripRevealed.value) return null;

      if (activeScreen.value === 'spreads') {
        const selected = selectedPosition.value;
        return selected?.card?.faceUp ? selected.card : null;
      }

      if (isShuffling.value) return null;

      const card = isExiting.value ? outgoingCard.value : topCard.value;
      return card?.faceUp ? card : null;
    });

    // Ciclos de descripción (SPEC 22/28/29/46): una sola fábrica para la
    // carta y la posición. La carta arranca en la variante de su orientación;
    // la posición, en la primera. El índice es efímero y no se persiste.
    const cardDescriptions = createDescriptionCycler({
      source: cardDescriptionCard,
      definitions: CARD_DESCRIPTION_VARIANTS,
      resetIndex: (variants, card) => preferredDescriptionIndex(variants, orientationOf(card)),
    });

    // Posición seleccionada cuya descripción superior debe mostrarse, o
    // null. Solo existe en la pantalla de tiradas y se muestra aunque
    // el hueco esté vacío o la carta esté boca abajo.
    const positionDescription = computed(() => {
      if (activeScreen.value !== 'spreads') return null;
      if (!showPositionDescription.value) return null;
      return selectedPosition.value ?? null;
    });

    // Variantes de la posición (SPEC 22): descripción principal y
    // alternativa, con el mismo ciclo efímero que la carta.
    const positionDescriptions = createDescriptionCycler({
      source: positionDescription,
      definitions: POSITION_DESCRIPTION_VARIANTS,
      resetIndex: () => 0,
    });

    // En la tirada, "hay algo que ocultar" son las descripciones realmente
    // renderizadas, no overlaysHidden: sin seleccion no hay nada que cerrar
    // aunque el estado diga que los overlays estan visibles (SPEC 33).
    const spreadsOverlaysVisible = computed(() =>
      activeScreen.value === 'spreads' &&
      !overlaysHidden.value &&
      !!(positionDescriptions.text.value || cardDescriptions.text.value));

    const positionDescriptionTitle = computed(() => {
      const position = positionDescription.value;
      if (!position) return '';
      const index = spread.value.positions.indexOf(position) + 1;
      return `${index}. ${position.name}`;
    });

    // Vistas planas para la plantilla: un objeto por panel con texto, etiquetas
    // y acciones. Evita devolver catorce refs sueltas al `setup`.
    const cardDescriptionView = computed(() => ({
      title: cardDescriptionCard.value?.name ?? '',
      text: cardDescriptions.text.value,
      currentLabel: cardDescriptions.label.value,
      canCycle: cardDescriptions.canCycle.value,
      previousLabel: cardDescriptions.previousLabel.value,
      nextLabel: cardDescriptions.nextLabel.value,
      previous: cardDescriptions.previous,
      next: cardDescriptions.next,
    }));

    const positionDescriptionView = computed(() => ({
      title: positionDescriptionTitle.value,
      text: positionDescriptions.text.value,
      currentLabel: positionDescriptions.label.value,
      canCycle: positionDescriptions.canCycle.value,
      previousLabel: positionDescriptions.previousLabel.value,
      nextLabel: positionDescriptions.nextLabel.value,
      previous: positionDescriptions.previous,
      next: positionDescriptions.next,
    }));

    // Recuperar la red no condena una carta hasta recargar (SPEC 43): la
    // caché vacía los fallos y re-encola las URL fallidas con su prioridad.
    const retryFailedImages = () => {
      artCache.retryFailed();
    };
    window.addEventListener('online', retryFailedImages);

    // Ruta de reinicio explícita del administrador (SPEC 15) y del
    // arranque de tiradas (SPEC 08/13): fija la baraja activa, repone la
    // baraja desde su definición, deja la tirada vacía, reinicia puntero,
    // orientaciones, barajado, toques y animaciones, y deja pendiente el
    // ajuste de la vista al volver a tiradas. No aplica la guardia de
    // partida del arranque: el administrador la usa solo tras una acción
    // válida (confirmada si hay cartas).
    // Reinicio de la lectura (SPEC 26/47): cancela temporizadores y toques,
    // vacía giros, barajado y animaciones, y repone baraja y tirada. Las
    // animaciones y el barajado se limpian con el `reset()` de su sesión.
    const resetReading = (deckId, definition) => {
      currentDeckId.value = deckId;
      timers.stopAll();
      clearPendingTap(); clearPendingDeckTap(); clearPendingGridTap();
      gridTapPointer = null;
      deckRotationTracker.reset(); spreadRotationTracker.reset();
      clearOrientationPreview(); orientationPulse.value = null;
      resetShuffle(); resetAnimation(); resetDeckGrid(); resetIdleHint();
      queuedIntent = null;
      deckTapPointer = null; resetView();
      selectedPosition.value = null;
      placementHistory.length = 0;
      pointerX.value = 0; pointerY.value = 0; dragSource.value = null; isDragging.value = false;
      // La baraja en juego arranca barajada (SPEC 58): lista para tirar,
      // como espera quien llega; el orden de fábrica pasa a ser una acción
      // explícita («⇅ Ordenar» en la ayuda).
      deck.value = buildShuffledDeck();
      spread.value = copySpread(definition);
    };

    const restartGame = (deckId, spreadId) =>
      resetReading(deckId, getSpreadDefinition(spreadId));

    // Cambio de tirada conservando la baraja activa (arranque y uso
    // interno); el administrador usa restartGame con baraja y tirada.
    const changeSpread = (id) => restartGame(currentDeckId.value, id);

    // Restablecer la baraja y la tirada actuales (SPEC 26/58): misma baraja
    // y misma tirada activos, sin tocar las preferencias. Solo pregunta si
    // hay lectura en curso —cartas colocadas, cartas boca arriba o
    // historial de colocaciones—, medido por hasFreshReading (SPEC 57): el
    // orden y las invertidas dejan de contar porque la baraja arranca
    // barajada y barajar, cortar u ordenar no destruyen ninguna tirada.
    const hasGameStateToLose = () => !hasFreshReading.value;
    // Devuelve si el reinicio se completó: los botones que además navegan
    // (el de la ayuda, SPEC 42) necesitan distinguir cancelar de reiniciar.
    const resetGame = () => {
      if (hasGameStateToLose() &&
          !window.confirm('¿Restablecer la baraja y la tirada? Se perderán las cartas colocadas y las cartas boca arriba.')) {
        return false;
      }
      restartGame(currentDeckId.value, spread.value.id);
      return true;
    };

    // Activa la tirada seleccionada sin cambiar la default (SPEC 15):
    // reinicia baraja y tirada; pide confirmación solo con cartas.
    const useSelectedSpread = () => {
      const spreadDefinition = selectedSpread.value;
      if (!spreadDefinition || spreadDefinition.id === spread.value.id) return;
      if (hasPlacedCards.value &&
          !window.confirm(`¿Usar la tirada «${spreadDefinition.name}»? Se reiniciarán la baraja y la tirada.`)) {
        return;
      }
      restartGame(currentDeckId.value, spreadDefinition.id);
      persistSettings({ activeSpreadId: spreadDefinition.id });
      adminError.value = '';
    };

    // Selecciona una fila de baraja para la vista previa; no activa nada
    const selectDeck = (id) => {
      selectedDeckId.value = id;
      adminError.value = '';
    };

    // Activa la baraja seleccionada (SPEC 15): reinicia baraja y tirada con
    // la definición elegida. Con cartas colocadas pide confirmación y,
    // si se cancela, no toca nada. Solo persiste el id activo.
    const useSelectedDeck = () => {
      const deckDefinition = selectedDeck.value;
      if (!deckDefinition || deckDefinition.id === currentDeckId.value) return;
      if (hasPlacedCards.value &&
          !window.confirm(`¿Usar la baraja «${deckDefinition.name}»? Se reiniciarán la baraja y la tirada.`)) {
        return;
      }
      restartGame(deckDefinition.id, spread.value.id);
      persistSettings({ activeDeckId: deckDefinition.id });
      adminError.value = '';
    };

    // Carga decks/<id>/deck.json desde el administrador: registra y
    // selecciona la baraja para la vista previa, sin activarla. Un id
    // inválido o un fallo se muestran inline y no cambian la baraja activa.
    const loadDeckById = async () => {
      if (isLoadingResource.value) return;
      const id = deckIdInput.value.trim();
      if (!id) {
        adminError.value = 'Escribe un id de baraja.';
        return;
      }
      if (!DECK_ID_PATTERN.test(id)) {
        adminError.value = 'El id de la baraja debe usar minúsculas, dígitos y guiones.';
        return;
      }
      adminError.value = '';
      isLoadingResource.value = true;
      try {
        const loadedDeck = await loadDeck(id);
        selectedDeckId.value = loadedDeck.id;
        deckIdInput.value = '';
      } catch (err) {
        const message = `No se pudo cargar la baraja «${id}»: ${err.message}`;
        console.warn(`No se pudo cargar la baraja "${id}" desde el administrador.`, err);
        if (adminTab.value === 'decks') adminError.value = message;
      } finally {
        isLoadingResource.value = false;
      }
    };

    // Carga spreads/<id>.json desde el administrador: registra y
    // selecciona la tirada para la vista previa, sin activarla. Un id
    // inválido o un fallo se muestran inline y no cambian la tirada activa.
    const loadSpreadById = async () => {
      if (isLoadingResource.value) return;
      const id = spreadIdInput.value.trim();
      if (!id) {
        adminError.value = 'Escribe un id de tirada.';
        return;
      }
      if (!SPREAD_ID_PATTERN.test(id)) {
        adminError.value = 'El id de la tirada debe usar minúsculas, dígitos y guiones.';
        return;
      }
      adminError.value = '';
      isLoadingResource.value = true;
      try {
        const loadedSpread = await loadSpread(id);
        selectedSpreadId.value = loadedSpread.id;
        spreadIdInput.value = '';
      } catch (err) {
        const message = `No se pudo cargar la tirada «${id}»: ${err.message}`;
        console.warn(`No se pudo cargar la tirada "${id}" desde el administrador.`, err);
        if (adminTab.value === 'spreads') adminError.value = message;
      } finally {
        isLoadingResource.value = false;
      }
    };

    // Interruptores de Ajustes (SPEC 15/46): aplican el cambio al instante y
    // persisten solo el campo correspondiente. La lista alimenta el `v-for`
    // de la plantilla; añadir una visibilidad es una línea.
    const settingsRefs = {
      showDebugBar,
      showSpreadStrip,
      showCardDescription,
      showPositionDescription,
      reversedCards,
    };

    const setSetting = (key, value) => {
      settingsRefs[key].value = value;
      persistSettings({ [key]: value });
    };

    const SETTINGS_TOGGLES = [
      { key: 'showDebugBar', label: 'Franja de debug' },
      { key: 'showSpreadStrip', label: 'Franja de tirada' },
      { key: 'showCardDescription', label: 'Descripción de la carta' },
      { key: 'showPositionDescription', label: 'Descripción de la posición' },
    ];

    const settingsToggles = computed(() => SETTINGS_TOGGLES.map((toggle) => ({
      ...toggle,
      checked: settingsRefs[toggle.key].value,
    })));

    // Restaurar valores por defecto (SPEC 15/20): confirma, borra la
    // clave, vuelve a la baraja y la tirada por defecto, restaura la
    // visibilidad por defecto de franjas y descripciones, y reinicia baraja
    // y tirada. Si `rws` no está disponible, usa la baraja incrustada; un
    // fallo de carga se ignora con un aviso.
    const restoreDefaults = async () => {
      if (isLoadingResource.value) return;
      if (!window.confirm('¿Restaurar los valores por defecto? Se borrarán las preferencias guardadas y se reiniciará la partida.')) {
        return;
      }
      let deckDefinition = availableDecks.value.find((deck) => deck.id === DEFAULT_DECK_ID);
      if (!deckDefinition && window.location.protocol !== 'file:') {
        isLoadingResource.value = true;
        try {
          deckDefinition = await loadDeck(DEFAULT_DECK_ID);
        } catch (err) {
          console.warn(`No se pudo cargar la baraja por defecto "${DEFAULT_DECK_ID}" al restaurar; se usa el respaldo.`, err);
        } finally {
          isLoadingResource.value = false;
        }
      }
      if (!deckDefinition) {
        deckDefinition = availableDecks.value.find((deck) => deck.id === builtInDeck.id)
          ?? availableDecks.value[0];
      }
      const spreadDefinition = availableSpreads.value.find((candidateSpread) => candidateSpread.id === DEFAULT_SPREAD_ID)
        ?? availableSpreads.value[0];
      if (!deckDefinition || !spreadDefinition) {
        adminError.value = 'No hay recursos disponibles para restaurar los valores por defecto.';
        return;
      }
      settings.clear();
      storageAvailable.value = settings.isAvailable();
      currentDeckId.value = deckDefinition.id;
      showDebugBar.value = false;
      showSpreadStrip.value = true;
      showCardDescription.value = true;
      showPositionDescription.value = true;
      reversedCards.value = false;
      selectedDeckId.value = deckDefinition.id;
      selectedSpreadId.value = spreadDefinition.id;
      deckIdInput.value = '';
      spreadIdInput.value = '';
      adminError.value = '';
      restartGame(deckDefinition.id, spreadDefinition.id);
    };

    // Activa una baraja ya registrada solo si la partida no fue
    // manipulada: tirada vacía y sin gesto en curso (SPEC 12). Repone
    // la baraja en juego desde la definición para que las cartas vengan
    // de la baraja nueva; el barajado y los volteos nunca tocan la
    // definición, así que la baraja arranca completa y barajada (SPEC 58).
    const activateDeck = (deckDefinition) => {
      const isSpreadEmpty = spread.value.positions.every((position) => position.card === null);
      const isGestureInProgress = isDragging.value || shufflePhase.value !== 'idle' ||
        isExiting.value || isIncoming.value || isTurningDeck.value;
      if (!isSpreadEmpty || isGestureInProgress) return false;
      currentDeckId.value = deckDefinition.id;
      deck.value = buildShuffledDeck();
      placementHistory.length = 0;
      return true;
    };

    // Activa una tirada ya registrada solo si la partida no fue
    // manipulada: tirada vacía y sin gesto en curso (SPEC 13). Reinpone
    // la tirada desde la definición para que quede vacía; la colocación
    // de cartas y el barajado nunca tocan la definición.
    const activateSpread = (spreadDefinition) => {
      const isSpreadEmpty = spread.value.positions.every((position) => position.card === null);
      const isGestureInProgress = isDragging.value || shufflePhase.value !== 'idle' ||
        isExiting.value || isIncoming.value || isTurningDeck.value;
      if (!isSpreadEmpty || isGestureInProgress) return false;
      changeSpread(spreadDefinition.id);
      return true;
    };

    // Id pedido por ?deck=<id> (gancho de desarrollo, SPEC 12): null si
    // falta o si no cumple el patrón (con aviso). El arranque decide la
    // preferencia persistida o el default; la URL no se persiste.
    // Id pedido por la URL (ganchos de desarrollo, SPEC 12/13): null si falta
    // o no cumple el patrón (con aviso). El arranque decide la preferencia
    // persistida o el default; la URL no se persiste.
    const getRequestedId = (param, pattern) => {
      const value = new URLSearchParams(window.location.search).get(param);
      if (!value) return null;
      if (!pattern.test(value)) {
        console.warn(`?${param}="${value}" no es un id válido; se ignora.`);
        return null;
      }
      return value;
    };

    // Arranque de la baraja (SPEC 12/15/18): el id de la URL, el activo
    // persistido, el default y el onboarding. La cadena y el registro los
    // resuelve el cargador; aquí solo se eligen los candidatos.
    const bootDeck = async () => {
      await deckResources.boot([
        getRequestedId('deck', DECK_ID_PATTERN),
        initialSettings.activeDeckId,
        DEFAULT_DECK_ID,
        ONBOARDING_DECK_ID,
      ], activateDeck, {
        onExhausted: () => console.warn(
          `No se pudo activar ninguna baraja de respaldo; se mantiene "${currentDeckId.value}".`),
      });
    };

    // Arranque de la tirada (SPEC 13/15/18/20): misma cadena que la baraja.
    const bootSpread = async () => {
      await spreadResources.boot([
        getRequestedId('spread', SPREAD_ID_PATTERN),
        initialSettings.activeSpreadId,
        DEFAULT_SPREAD_ID,
        ONBOARDING_SPREAD_ID,
      ], activateSpread, {
        onExhausted: () => console.warn(
          `No se pudo activar ninguna tirada de respaldo; se mantiene "${spread.value.id}".`),
      });
    };

    // El administrador lista las barajas registradas. Si el activo no es el
    // default, se registra `rws` sin activarlo para que aparezca; por
    // file:// no se intenta, para no generar un fetch condenado a fallar.
    const preloadDefaultDeck = async () => {
      if (window.location.protocol === 'file:') return;
      if (currentDeckId.value === DEFAULT_DECK_ID) return;
      await deckResources.preload([DEFAULT_DECK_ID]);
    };

    // Registra los recursos externos conocidos para que el administrador los
    // ofrezca como opciones, sin activarlos. No hay descubrimiento: las listas
    // son explícitas y solo se cargan por HTTP.
    const preloadAdminResources = async () => {
      if (window.location.protocol === 'file:') return;
      await deckResources.preload(PRELOAD_DECK_IDS);
      await spreadResources.preload(PRELOAD_SPREAD_IDS);
    };

    // Arranque secuenciado (SPEC 15): primero la baraja, después la tirada.
    // Así la tirada reinicia la baraja ya elegida y el registro de recursos
    // para el administrador no altera ninguno de los dos. No se escriben
    // preferencias.
    onMounted(async () => {
      await bootDeck();
      await bootSpread();
      await preloadDefaultDeck();
      await preloadAdminResources();
    });

    // Acciones de carta de la baraja (SPEC 31): el gesto resuelve la direccion
    // y estas funciones ejecutan la accion, de modo que el teclado pueda
    // reutilizarlas. Solo comprueban sus propias precondiciones; los
    // guards de animacion los pone quien las llama.
    const placeTopCard = () => {
      if (!activePosition.value || deck.value.length === 0) return;
      // La cima se coloca en la posicion activa con su propia orientacion
      // (SPEC 26); la carta sale de la baraja (no pasa al fondo) y sigue su
      // camino hacia afuera por arriba. Con la baraja agotada no hay carta
      // que colocar (una baraja puede tener menos cartas que posiciones).
      outgoingCard.value = deck.value[0]; // la carta que se coloca
      // Copia de la carta: la tirada guarda su propia copia, sin compartir
      // el objeto de la definicion. La posicion se recuerda para el LIFO.
      const placedPosition = activePosition.value;
      placedPosition.card = { ...deck.value.shift() };
      placementHistory.push(placedPosition);
      revealSpreadOnPlacement();
      startExit({ x: 0, y: -(window.innerHeight + cardHeight.value) });
    };

    const advanceDeckAnimated = () => {
      if (deck.value.length === 0) return;
      // La cima pasa al fondo y la siguiente ocupa la cima con su propia
      // orientacion; la saliente sigue su camino hacia afuera por la
      // izquierda.
      outgoingCard.value = deck.value[0]; // la carta que se avanza
      sendTopToBottom();
      startExit({ x: -(window.innerWidth + cardWidth.value), y: 0 });
    };

    const bringBottomAnimated = () => {
      if (deck.value.length === 0) return;
      // La carta del fondo entra desde la izquierda y se posa en la cima;
      // la cima anterior queda debajo, sin salir ni voltearse (SPEC 26).
      // Si venía del arrastre, la vista previa ya la tiene en pantalla y la
      // entrada arranca desde esa misma posición para que no haya salto;
      // sin arrastre (teclado) arranca desde fuera de pantalla, como antes.
      const previewing = previewingIncoming.value;
      const fromX = previewing
        ? incomingPreviewX.value
        : -(window.innerWidth + cardWidth.value);
      const fromLeft = previewing;
      bringBottomToTop();
      if (fromX < 0) {
        startIncoming({ x: fromX, y: 0 }, { fromLeft });
        return;
      }
      // Vista previa ya centrada: basta el cambio de datos. La cima se
      // recoloca sin animar el giro y la vista previa se oculta igual.
      noTransition.value = true;
      nextTick(() => {
        if (cardRef.value) void cardRef.value.offsetHeight;
        noTransition.value = false;
      });
    };

    const recallLastPlaced = () => {
      // Devuelve la ultima carta colocada (LIFO) al tope con su
      // orientacion; la cima anterior queda debajo y la devuelta entra
      // desde arriba (SPEC 26). Si venía del arrastre, la vista previa ya
      // la tiene en pantalla: la entrada arranca desde esa misma posición
      // para que no haya salto. Sin arrastre (teclado) desde fuera de
      // pantalla, como antes.
      const previewing = previewingReturn.value;
      const fromY = previewing
        ? incomingReturnY.value
        : -(window.innerHeight + cardHeight.value);
      const returnedCard = returnLastPlaced();
      if (!returnedCard) return;
      deck.value.unshift(returnedCard);
      if (fromY < 0) {
        startIncoming({ x: 0, y: fromY });
        return;
      }
      // Vista previa ya centrada: basta el cambio de datos. La cima se
      // recoloca sin animar el giro y la vista previa se oculta igual.
      noTransition.value = true;
      nextTick(() => {
        if (cardRef.value) void cardRef.value.offsetHeight;
        noTransition.value = false;
      });
    };

    // Barajado (SPEC 39): fases compartidas por el puntero y la tecla B.
    // Tamaño real de la carta y umbrales de los gestos: horizontal
    // 25% del ancho, vertical 25% del alto
    const cardWidth = ref(0);
    const cardHeight = ref(0);
    const thresholdX = computed(() => cardWidth.value * 0.25);
    const thresholdY = computed(() => cardHeight.value * 0.25);

    // Dirección del arrastre, resuelta de los desplazamientos
    // normalizados: ratioX = |pointerX| / thresholdX; ratioY = |pointerY| / thresholdY;
    // dominantRatio = max(ratioX, ratioY); secondaryRatio = min(ratioX, ratioY).
    // - razón menor/mayor >= 0.5 (≈ 45° ± 18°) → hacia esquina (cuál,
    //   según los signos): la cima queda neutra y al soltar no se
    //   completa ningún gesto de carta (las acciones de esquina van
    //   en spec propio).
    // - razón < 0.5 → cardinal por el eje dominante (el de mayor
    //   desplazamiento): la cima acompaña solo por ese eje.
    // - sin arrastre o sin desplazamiento → null.
    // `strength` queda expuesto: es el desplazamiento normalizado del eje
    // dominante (gesto completable e indicador encendido cuando >= 1).
    const direction = computed(() => {
      // Modo barajado: gestos e indicadores suspendidos (SPEC 05)
      if (isShuffling.value) return null;
      if (!isDragging.value || !thresholdX.value || !thresholdY.value) return null;
      const ratioX = Math.abs(pointerX.value) / thresholdX.value;
      const ratioY = Math.abs(pointerY.value) / thresholdY.value;
      const dominantRatio = Math.max(ratioX, ratioY);
      const secondaryRatio = Math.min(ratioX, ratioY);
      if (dominantRatio === 0) return null;
      if (secondaryRatio / dominantRatio >= 0.5) {
        const verticalEdge = pointerY.value < 0 ? 'top' : 'bottom';
        const horizontalEdge = pointerX.value < 0 ? 'left' : 'right';
        return { kind: 'corner', corner: `${verticalEdge}-${horizontalEdge}`, strength: dominantRatio };
      }
      if (ratioX > ratioY) {
        return { kind: 'cardinal', side: pointerX.value < 0 ? 'left' : 'right', strength: dominantRatio };
      }
      return { kind: 'cardinal', side: pointerY.value < 0 ? 'top' : 'bottom', strength: dominantRatio };
    });

    // Lado cardinal encendido durante el arrastre: el dominante, solo
    // cuando su desplazamiento normalizado (strength) supera el umbral;
    // null si apagado. Lleva la zona y el tono del comando (SPEC 35): el
    // color dice qué hará el gesto, no solo hacia dónde va.
    const litSide = computed(() => {
      const gesture = direction.value;
      if (!(gesture && gesture.kind === 'cardinal' && gesture.strength >= 1)) return null;
      return { zone: gesture.side, tone: zoneTone(gesture) };
    });

    // Cuadrante de esquina encendido durante el arrastre, con la zona y el
    // tono del comando que se ejecutará al soltar
    const litCorner = computed(() => {
      const gesture = direction.value;
      if (!(gesture && gesture.kind === 'corner' && gesture.strength >= 1)) return null;
      return { zone: gesture.corner, tone: zoneTone(gesture) };
    });

    // Orden físico de las zonas (SPEC 24/34): el mismo del diagrama de la
    // ayuda. Qué comando vive en cada zona se declara en el catálogo.
    const ZONE_ORDER = [
      'top-left', 'top-right', 'bottom-right', 'bottom-left',
      'top', 'left', 'right', 'bottom',
    ];

    // Tecla = posición física: la rejilla QWERTY (Q W E / A S D / Z X C)
    // es la rejilla de zonas de la pantalla. KeyS no es zona: muestra
    // franjas y descripciones. Sigue siendo la única fuente de la rejilla.
    const KEY_GRID = {
      KeyQ: { kind: 'corner', zone: 'top-left' },
      KeyW: { kind: 'side',   zone: 'top' },
      KeyE: { kind: 'corner', zone: 'top-right' },
      KeyA: { kind: 'side',   zone: 'left' },
      KeyD: { kind: 'side',   zone: 'right' },
      KeyZ: { kind: 'corner', zone: 'bottom-left' },
      KeyX: { kind: 'side',   zone: 'bottom' },
      KeyC: { kind: 'corner', zone: 'bottom-right' },
    };

    // Tablas derivadas (SPEC 46): comando por zona, teclas de la baraja (rejilla
    // + extras del catálogo) y reflejo visual (comando -> zona).
    const {
      zoneCommands: ZONE_COMMANDS,
      keymapDeck: DECK_KEYMAP,
      keymapSpreads: SPREADS_KEYMAP,
      keymapDeckGrid: DECK_GRID_KEYMAP,
      keymapDeckGridExpanded: DECK_GRID_EXPANDED_KEYMAP,
      keyFeedback: KEY_FEEDBACK,
    } = createCommandTables({ keyGrid: KEY_GRID, zoneOrder: ZONE_ORDER });

    // Zona resuelta de un gesto (esquina o lado) y su comando
    const gestureZone = (g) => !g ? null : g.kind === 'corner' ? g.corner : g.side;
    const gestureCommand = (g) => {
      const zone = gestureZone(g);
      return zone ? ZONE_COMMANDS[zone] ?? null : null;
    };

    // Tono del feedback por comando (SPEC 35): el color sigue al comando,
    // no a la zona. Así el gesto y la tecla del mismo comando coinciden.
    const toneOf = (commandId) => COMMAND_CATALOG[commandId]?.tone ?? null;
    const zoneTone = (gesture) => toneOf(gestureCommand(gesture));

    // Reflejo del atajo de teclado (SPEC 31/34): ilumina durante ~180 ms
    // la misma zona que su gesto, solo en la pantalla de la baraja (allí viven
    // las esquinas). En la tirada no hay zonas: si el comando tiene botón,
    // se enciende el botón. Es efímero y solo visual (la capa es
    // aria-hidden). Si hay un gesto en curso, manda el gesto.
    const FLASH_MS = 180;
    const flashCorner = ref(null);
    const flashSide = ref(null);
    const activeCorner = computed(() => litCorner.value ?? flashCorner.value);
    const activeSide = computed(() => litSide.value ?? flashSide.value);
    const flashZone = (zone, tone) => {
      if (!zone) return;
      timers.stop('flash-zone');
      flashCorner.value = zone.kind === 'corner' ? { zone: zone.zone, tone } : null;
      flashSide.value = zone.kind === 'side' ? { zone: zone.zone, tone } : null;
      timers.after('flash-zone', FLASH_MS, () => {
        flashCorner.value = null;
        flashSide.value = null;
      });
    };

    // Clase de una zona iluminada (SPEC 35): `lit` y el tono del comando.
    // La plantilla la usa en vez de comparar cadenas contra activeCorner.
    const activeZoneFor = (kind) =>
      kind === 'corner' ? activeCorner.value : activeSide.value;
    const zoneClass = (kind, zone) => {
      const active = activeZoneFor(kind);
      return active?.zone === zone ? ['lit', `tone-${active.tone}`] : [];
    };

    // Destello del botón que representa al comando cuando la pantalla no
    // tiene zonas (SPEC 34): en la tirada, `E` enciende «⚙ Admin» antes de
    // que el administrador termine de entrar.
    const buttonFlash = ref(null);
    const flashButton = (id) => {
      buttonFlash.value = id;
      timers.after('flash-button', FLASH_MS, () => { buttonFlash.value = null; });
    };
    // Clases del botón «?» (SPEC 35/41/42): al destellar toma el tono del
    // comando que lo enciende; el color no se escribe en la plantilla.
    // `toggleHelp` es el único comando de ayuda (gesto, E, ? y F1).
    const helpButtonClass = computed(() => {
      if (buttonFlash.value !== 'toggleHelp') return [];
      const tone = toneOf('toggleHelp');
      return tone ? ['flash', `tone-${tone}`] : ['flash'];
    });
    const flashFeedback = (id) => {
      if (activeScreen.value === 'deck') flashZone(KEY_FEEDBACK[id], toneOf(id));
      else if (activeScreen.value === 'spreads' && COMMAND_CATALOG[id]?.button) flashButton(id);
    };

    // Doble toque en la pantalla de la baraja (SPEC 14): dos toques breves
    // sobre el mismo objetivo. El primero queda pendiente ~300 ms y el
    // segundo dispara la acción; un toque simple no hace nada. Estado
    // auxiliar, no persistente.
    // Toque en curso (interno, no reactivo): punto de partida y si dejó
    // de ser un toque por arrastre o multitáctil
    let deckTapPointer = null; // { id, x, y, isCanceled }

    // Limpia el toque pendiente y su ventana (idempotente). El detector se
    // construye más abajo, cuando existe `applyDeckDoubleTap`.
    const clearPendingDeckTap = () => deckTaps.cancel();

    // Objetivo del toque por coordenadas: la franja (prioridad, está sobre
    // la carta) o la cima, incluido el puntero que la cubre
    const findDeckTapTarget = (x, y) => {
      const isInside = (rect) => x >= rect.left && x <= rect.right &&
                              y >= rect.top && y <= rect.bottom;
      if (pointerRef.value && isInside(pointerRef.value.getBoundingClientRect())) return 'pointer';
      if (stripRef.value && isInside(stripRef.value.getBoundingClientRect())) return 'strip';
      if (cardRef.value && isInside(cardRef.value.getBoundingClientRect())) return 'card';
      return null;
    };

    // Acción del doble toque: en la franja, abrir la pantalla de tiradas;
    // en la cima, voltearla. La orientación es la de la propia carta y
    // persiste al navegar (SPEC 14/26)
    const applyDeckDoubleTap = (target) => {
      // Durante la salida, la entrada, el giro o el barajado no hay
      // pantalla estable
      if (isExiting.value || isIncoming.value || isTurningDeck.value || isShuffling.value) return;
      if (target === 'strip') {
        replaceScreen('spreads');
        return;
      }
      if (target !== 'card' || !topCard.value) return;
      flipTopCard();
    };

    // Detector de toques de la baraja (SPEC 14/47/50): un simple en el puntero
    // o en la carta alterna los mismos overlays (SPEC 23/30/50); un simple
    // en la franja no hace nada; el doble en el puntero o la carta voltea
    // la cima y en la franja abre la tirada.
    const deckTaps = createTapDetector({
      timers,
      key: 'deck-tap',
      onSingle: (target) => {
        if (target === 'pointer' || target === 'card') toggleOverlays();
      },
      onDouble: (target) => {
        applyDeckDoubleTap(target === 'pointer' ? 'card' : target);
      },
    });

    // Registra un toque válido: el detector decide simple o doble. Un toque
    // en el puntero no se arma mientras la baraja anima.
    const registerDeckTap = (target) => {
      if (!target) {
        clearPendingDeckTap();
        return;
      }
      if (target === 'pointer' &&
          (isExiting.value || isIncoming.value || isTurningDeck.value || isShuffling.value)) {
        return;
      }
      deckTaps.register(target);
    };

    const onDeckPointerDown = (event) => {
      // Solo con la pantalla de la baraja activa y el botón principal
      if (activeScreen.value !== 'deck' || event.button !== 0) return;
      // Rotación de dos dedos (SPEC 40): el tracker ve todos los punteros.
      // Va en captura, antes del `down` de Interact, para que el segundo
      // dedo cuente antes de decidir si arranca la carga del barajado.
      deckRotationTracker.begin(event.pointerId, event.clientX, event.clientY);
      if (deckRotationTracker.pointerCount() > 1) {
        // Dos dedos cancelan la carga del barajado: el gesto es un giro.
        timers.stop('shuffle-charge');
        if (shufflePhase.value === 'charging') shufflePhase.value = 'idle';
      }
      // Un segundo puntero invalida el toque en curso (multitáctil)
      if (deckTapPointer) {
        deckTapPointer.isCanceled = true;
        clearPendingDeckTap();
      }
      deckTapPointer = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        isCanceled: !event.isPrimary,
      };
    };

    const onDeckPointerMove = (event) => {
      deckRotationTracker.move(event.pointerId, event.clientX, event.clientY);
      if (!deckTapPointer || event.pointerId !== deckTapPointer.id) return;
      // Superar la tolerancia (~10 px) convierte el gesto en arrastre:
      // deja de ser un toque y descarta el pendiente
      if (Math.hypot(event.clientX - deckTapPointer.x,
                     event.clientY - deckTapPointer.y) > 10) {
        deckTapPointer.isCanceled = true;
        clearPendingDeckTap();
      }
    };

    const onDeckPointerUp = (event) => {
      deckRotationTracker.end(event.pointerId);
      if (!deckTapPointer || event.pointerId !== deckTapPointer.id) return;
      const wasCanceled = deckTapPointer.isCanceled;
      deckTapPointer = null;
      if (wasCanceled || activeScreen.value !== 'deck') return;
      registerDeckTap(findDeckTapTarget(event.clientX, event.clientY));
    };

    const onDeckPointerCancel = (event) => {
      deckRotationTracker.end(event.pointerId);
      if (!deckTapPointer || event.pointerId !== deckTapPointer.id) return;
      deckTapPointer = null;
      clearPendingDeckTap();
    };

    // Toque en la cuadrícula (SPEC 49/50): `resolveGridTap` decide la acción
    // a partir del estado del primer toque; la ventana y el registro siguen
    // en el detector. La selección de una carta no seleccionada es inmediata;
    // el volteo de una seleccionada espera la ventana para distinguir el
    // doble toque que abre la ampliada.
    const applyGridTapAction = (action, deckIndex) => {
      if (activeScreen.value !== 'deckGrid') return;
      if (action === 'select') {
        if (gridSelectedDeckIndex.value !== deckIndex) gridSelectCard(deckIndex);
        return;
      }
      if (action === 'flip') {
        dispatch('flipGridCard', { deckIndex }, { flash: false });
        return;
      }
      if (action === 'expand') {
        if (gridSelectedDeckIndex.value !== deckIndex) gridSelectCard(deckIndex);
        openExpandedCard();
      }
    };

    const toggleExpandedOverlays = () => {
      if (activeScreen.value !== 'deckGrid' ||
          gridExpandedDeckIndex.value === null) return;
      toggleOverlays();
    };

    const gridTaps = createTapDetector({
      timers,
      key: 'grid-tap',
      onSingle: (target, context) => {
        if (target === 'expanded') {
          toggleExpandedOverlays();
          return;
        }
        const action = resolveGridTap({
          selected: context?.selected ?? false,
          faceUp: context?.faceUp ?? false,
          doubleTap: false,
        });
        applyGridTapAction(action, target);
      },
      onDouble: (target, context) => {
        if (target === 'expanded') {
          if (activeScreen.value === 'deckGrid' &&
              gridExpandedDeckIndex.value !== null) {
            collapseExpandedCard();
          }
          return;
        }
        const action = resolveGridTap({
          selected: context?.selected ?? false,
          faceUp: context?.faceUp ?? false,
          doubleTap: true,
        });
        applyGridTapAction(action, target);
      },
    });

    const clearPendingGridTap = () => gridTaps.cancel();

    // Un toque sobre una carta no seleccionada se selecciona al instante;
    // el contexto del primer toque viaja al detector para resolver el doble
    // con el estado inicial, no con la selección ya aplicada.
    const registerGridTap = (target) => {
      if (activeScreen.value !== 'deckGrid') return;
      if (target === 'expanded') {
        if (gridExpandedDeckIndex.value !== null) gridTaps.register('expanded');
        return;
      }
      const deckIndex = target;
      const card = deck.value[deckIndex];
      if (!card) return;
      const isSamePending = gridTaps.isPending() &&
        gridTaps.pendingTarget() === deckIndex;
      const context = {
        selected: gridSelectedDeckIndex.value === deckIndex,
        faceUp: !!card.faceUp,
      };
      if (!isSamePending &&
          resolveGridTap({ ...context, doubleTap: false }) === 'select') {
        gridSelectCard(deckIndex);
      }
      gridTaps.register(deckIndex, context);
    };

    // Solo los objetivos de carta arman el toque: las `.grid-card` del grid y
    // `.grid-expanded-card` en la ampliada. El panel de descripción vive en
    // `.description-layer` y queda fuera.
    const gridTapTargetOf = (element) => {
      if (element?.closest?.('.grid-expanded-card')) return 'expanded';
      const card = element?.closest?.('.grid-card');
      const rawIndex = card?.dataset?.deckIndex;
      if (rawIndex === undefined || rawIndex === '') return null;
      const deckIndex = Number(rawIndex);
      return Number.isInteger(deckIndex) ? deckIndex : null;
    };

    const findGridTapTargetAt = (x, y) => {
      const element = document.elementFromPoint?.(x, y);
      return gridTapTargetOf(element);
    };

    const onGridPointerDown = (event) => {
      if (activeScreen.value !== 'deckGrid' || event.button !== 0) return;
      const target = gridTapTargetOf(event.target);
      if (target === null) {
        gridTapPointer = null;
        clearPendingGridTap();
        return;
      }
      if (gridTapPointer) {
        gridTapPointer.isCanceled = true;
        clearPendingGridTap();
      }
      gridTapPointer = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        target,
        isCanceled: !event.isPrimary,
      };
    };

    const onGridPointerMove = (event) => {
      if (!gridTapPointer || event.pointerId !== gridTapPointer.id) return;
      if (Math.hypot(event.clientX - gridTapPointer.x,
                     event.clientY - gridTapPointer.y) > 10) {
        gridTapPointer.isCanceled = true;
        clearPendingGridTap();
      }
    };

    const onGridPointerUp = (event) => {
      if (!gridTapPointer || event.pointerId !== gridTapPointer.id) return;
      const wasCanceled = gridTapPointer.isCanceled;
      const startedTarget = gridTapPointer.target;
      gridTapPointer = null;
      if (wasCanceled || activeScreen.value !== 'deckGrid') return;
      const endedTarget = findGridTapTargetAt(event.clientX, event.clientY);
      if (endedTarget !== startedTarget) {
        clearPendingGridTap();
        return;
      }
      registerGridTap(startedTarget);
    };

    const onGridPointerCancel = (event) => {
      if (!gridTapPointer || event.pointerId !== gridTapPointer.id) return;
      gridTapPointer = null;
      clearPendingGridTap();
    };

    // --- Entrada de teclado (SPEC 31) ---

    // Cursor de la tirada: reutiliza selectedPosition (anillo
    // .slot.selected con z-index 5 y descripcion superior). Los numeros y
    // N/P solo mueven el cursor; Enter confirma.
    const selectPosition = (position) => {
      // Cancela la ventana del toque simple de ~300 ms: un tap a medias no
      // debe reescribir la seleccion que acaba de fijar el teclado.
      clearPendingTap();
      selectedPosition.value = position;
    };

    // Mueve el cursor en orden de lectura con vuelta. Sin seleccion previa,
    // empieza en la posicion activa (primer hueco). No hay navegacion
    // espacial: las posiciones cruzadas comparten location (0, 0).
    const moveSelection = (offset) => {
      const positions = spread.value.positions;
      if (positions.length === 0) return;
      const currentIndex = selectedPosition.value
        ? positions.indexOf(selectedPosition.value)
        : -1;
      if (currentIndex === -1) {
        selectPosition(activePosition.value ?? positions[0]);
        return;
      }
      selectPosition(positions[(currentIndex + offset + positions.length) % positions.length]);
    };

    // Enter/Espacio: mismo efecto que el doble toque. Coloca la cima si el
    // hueco esta vacio, voltea si esta ocupado y deja la posicion al
    // frente. El cursor se queda en la posicion.
    const confirmSelection = () => {
      const position = selectedPosition.value ?? activePosition.value;
      if (!position) return;
      applyDoubleTap(position);
      selectPosition(position);
    };

    // Mapa declarativo por pantalla. Se indexa por event.code (posicion
    // fisica de la tecla): la mnemónica es el teclado QWERTY de las
    // esquinas y los lados de la pantalla. Las teclas de zona se derivan de
    // KEY_GRID + ZONE_COMMANDS y las extra del catálogo (SPEC 46).
    const KEYMAPS = {
      deck: DECK_KEYMAP,
      spreads: SPREADS_KEYMAP,
      deckGrid: DECK_GRID_KEYMAP,
      deckGridExpanded: DECK_GRID_EXPANDED_KEYMAP,
      admin: {},
      help: {},
    };

    // Glosario breve de la ayuda (SPEC 42). Datos puros: la plantilla
    // pinta un <dl> y el texto no se repite. Los atajos no viven aquí.
    const HELP_GLOSSARY = [
      { term: 'Baraja', definition: 'El conjunto de cartas que se barajan y se pasan de una en una.' },
      { term: 'Cuadrícula', definition: 'Vista de la baraja que muestra varias cartas a la vez, en su orden y orientación actuales.' },
      { term: 'Carta ampliada', definition: 'Vista a pantalla completa de una carta de la cuadrícula; muestra su cara o dorso reales y su descripción.' },
      { term: 'Tirada', definition: 'El conjunto de posiciones que se está leyendo.' },
      { term: 'Posición', definition: 'Cada hueco de la tirada, con su nombre y su lugar; puede estar vacío o tener una carta.' },
      { term: 'Puntero', definition: 'El icono que flota sobre la carta; se arrastra a una esquina o a un lado para ejecutar su acción.' },
      { term: 'Barajar', definition: 'Mezclar el orden de las cartas ocultas. Las que están boca arriba conservan su sitio.' },
      { term: 'Invertir', definition: 'Girar una carta 180° para leerla en su orientación invertida.' },
      { term: 'Al derecho / invertida', definition: 'Las dos orientaciones de una carta.' },
      { term: 'Boca arriba / boca abajo', definition: 'Si se ve la cara o el dorso.' },
      { term: 'Lectura principal / alternativa', definition: 'Las variantes de significado de una carta o posición; se recorren con las flechas.' },
      { term: 'Copiar', definition: 'Guardar la lectura completa en Markdown, en el portapapeles.' },
    ];

    // Numeros: seleccionan la posicion 1..10 (0 = decima). Teclado
    // numerico incluido. Fuera de rango no hacen nada.
    const DIGIT_INDEX = {
      Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4,
      Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Digit0: 9,
      Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3, Numpad5: 4,
      Numpad6: 5, Numpad7: 6, Numpad8: 7, Numpad9: 8, Numpad0: 9,
    };

    // Las etiquetas legibles viven en COMMAND_CATALOG (SPEC 46).

    // Etiqueta legible de cada zona de ZONE_COMMANDS (SPEC 41): la tabla
    // de gestos se deriva del mismo mapa que el feedback y el teclado.
    const ZONE_LABELS = {
      'top-left': 'Esquina superior izquierda',
      'top-right': 'Esquina superior derecha',
      'bottom-left': 'Esquina inferior izquierda',
      'bottom-right': 'Esquina inferior derecha',
      top: 'Lado superior',
      bottom: 'Lado inferior',
      left: 'Lado izquierdo',
      right: 'Lado derecho',
    };

    // Filas que no viven en KEYMAPS: dígitos y atajos globales. Son las
    // únicas que se escriben a mano; el resto se genera desde los mapas.
    const HELP_EXTRA_ROWS = [
      { keys: '1–9 / 0', action: 'Seleccionar la posición 1–10' },
    ];
    const GLOBAL_KEY_ROWS = [
      { keys: '? / F1', action: 'Abrir o cerrar la ayuda' },
      { keys: 'Esc', action: 'Cerrar la ayuda, el administrador, las descripciones, la carta ampliada o la cuadrícula; si no hay nada, volver a la baraja' },
      { keys: 'Ctrl/Cmd + C', action: 'Copiar la lectura en la tirada' },
    ];

    // Guía completa enlazada desde la ayuda. Ruta relativa: funciona por
    // HTTP y por file://, porque comparte carpeta con index.html.
    const DOCS_URL = './guia.html';

    // Repositorio en GitHub (SPEC 54), enlazado al final de la ayuda.
    const REPO_URL = 'https://github.com/akobashikawa/tarot-app';

    // Etiqueta de una tecla a partir de su event.code.
    const keyLabel = (code) => {
      if (code.startsWith('Key')) return code.slice(3);
      if (code.startsWith('Digit')) return code.slice(5);
      if (code === 'NumpadEnter') return 'Enter';
      if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
      return {
        ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
        Enter: 'Enter', NumpadEnter: 'Enter', Space: 'Espacio',
        PageUp: 'Re Pág', PageDown: 'Av Pág',
      }[code] ?? code;
    };

    // Agrupa un mapa (tecla→comando o zona→comando) en filas de ayuda:
    // las entradas que comparten comando comparten fila.
    const groupHelpRows = (map, labelOf) => {
      const byCommand = new Map();
      for (const [key, id] of Object.entries(map)) {
        if (!byCommand.has(id)) byCommand.set(id, []);
        byCommand.get(id).push(labelOf(key));
      }
      return [...byCommand].map(([id, keys]) => ({
        keys: [...new Set(keys)].join(' / '),
        action: COMMAND_CATALOG[id]?.label ?? id,
        tone: COMMAND_CATALOG[id]?.tone ?? null,
      }));
    };

    // Teclas por pantalla (SPEC 31/41): se generan desde KEYMAPS, así una
    // tecla nueva aparece sin tocar la plantilla de la ayuda.
    const keyboardHelp = computed(() => ({
      deck: groupHelpRows(KEYMAPS.deck, keyLabel),
      spreads: groupHelpRows(KEYMAPS.spreads, keyLabel),
      deckGrid: groupHelpRows(KEYMAPS.deckGrid, keyLabel),
      deckGridExpanded: groupHelpRows(KEYMAPS.deckGridExpanded, keyLabel),
    }));

    // Gestos por comando (SPEC 34/41): misma fuente que las esquinas y
    // los lados iluminados, sin una segunda tabla que mantener.
    const gestureHelp = computed(() =>
      groupHelpRows(ZONE_COMMANDS, (zone) => ZONE_LABELS[zone] ?? zone));

    // Comandos: mismo punto de entrada para el teclado y para cualquier
    // boton futuro. La política (`guarded`/`queueable`) vive en el catálogo;
    // aquí solo se vincula la función que ejecuta cada uno.
    const handlers = {
      placeTopCard,
      advanceDeck: advanceDeckAnimated,
      bringBottomToTop: bringBottomAnimated,
      recallLastPlacedCard: recallLastPlaced,
      turnDeck,
      flipTopCard,
      invertTopCard: () => toggleCardOrientation(topCard.value, { scope: 'deck' }),
      invertSelectedCard: () => toggleCardOrientation(selectedPosition.value?.card, {
        scope: 'position',
        position: selectedPosition.value,
      }),
      shuffleDeck: startKeyboardShuffle,
      openSpreadsScreen: () => pushScreen('spreads'),
      openDeckGrid: () => {
        if (activeScreen.value !== 'deck') return;
        resetDeckGrid();
        pushScreen('deckGrid');
      },
      openDeckScreen: () => {
        if (activeScreen.value === 'deckGrid' &&
            gridExpandedDeckIndex.value !== null) {
          collapseExpandedCard();
        }
        replaceScreen('deck');
      },
      toggleHelp: () => (activeScreen.value === 'help' ? closeHelp() : openHelp()),
      showOverlays,
      copyReading: copyReadingMarkdown,
      selectPosition,
      moveSelectionNext: () => moveSelection(1),
      moveSelectionPrevious: () => moveSelection(-1),
      confirmSelection,
      moveGridSelectionNext: () => moveGridSelection(1),
      moveGridSelectionPrevious: () => moveGridSelection(-1),
      gridNextPage,
      gridPreviousPage,
      flipGridCard,
      cutDeckAtSelected,
      expandPreviousCard: () => moveExpandedCard(-1),
      expandNextCard: () => moveExpandedCard(1),
      toggleExpandedOverlays,
    };

    const commands = Object.fromEntries(Object.entries(COMMAND_CATALOG).map(([id, meta]) => [
      id,
      { run: handlers[id], guarded: !!meta.guarded, queueable: !!meta.queueable },
    ]));

    // La baraja esta en una animacion bloqueante: salida, entrada, giro o
    // barajado. Centraliza el guard que antes estaba repetido.
    const isDeckBusy = computed(() =>
      isExiting.value || isIncoming.value || isTurningDeck.value || isShuffling.value);

    // Pista de inactividad (SPEC 57): la regla pura decide con las
    // condiciones reactivas de la app; la plantilla la lee para el puntero,
    // el fantasma y la esquina de la ayuda.
    const showIdleHint = computed(() => shouldShowIdleHint({
      isInviting: isIdleInviting.value,
      activeScreen: activeScreen.value,
      isDeckBusy: isDeckBusy.value,
      isDragging: isDragging.value || dragSource.value !== null,
      hasFreshReading: hasFreshReading.value,
      hintLearned: isIdleHintLearned.value,
    }));

    // Punto unico de entrada: si el comando esta guardado y la baraja esta
    // ocupado, se descarta o se encola (el ultimo gana); los desconocidos
    // se ignoran. `flash` permite desactivar el reflejo de zona cuando el
    // comando viene de un gesto (la zona ya esta encendida).
    const dispatch = (id, payload, { flash = true } = {}) => {
      const command = commands[id];
      if (!command) return;
      if (command.guarded && isDeckBusy.value) {
        if (command.queueable) queuedIntent = { id, payload };
        return;
      }
      lastCommand.value = id;
      // El reflejo solo aparece si el comando llega a ejecutarse (no cuando
      // se descarta por estar la baraja animando) y depende de la pantalla:
      // zona en la baraja, botón en la tirada (SPEC 34).
      if (flash) flashFeedback(id);
      command.run(payload);
    };

    // Al quedar libre la baraja, se ejecuta la intencion encolada.
    watch(isDeckBusy, (busy) => {
      if (busy || !queuedIntent) return;
      const intent = queuedIntent;
      queuedIntent = null;
      dispatch(intent.id, intent.payload);
    });

    // Rotación de dos dedos en la baraja (SPEC 40): el tracker es puro; aquí
    // se conecta con la presentación, el arrastre y el barajado. Solo se
    // arma con la cima boca arriba y sin arrastre en curso; el segundo dedo
    // congela el arrastre y cancela la carga del barajado.
    let deckRotationBase = 0;
    const deckRotationTracker = createRotationTracker({
      canStart: () => activeScreen.value === 'deck' && !isDeckBusy.value && !isDragging.value,
      hitTest: (x, y) => {
        const rect = cardRef.value?.getBoundingClientRect();
        if (!rect) return null;
        const inside = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
        return inside ? 'deck' : null;
      },
      isTargetFaceUp: () => topCard.value?.faceUp === true,
      onLock: () => {
        // El giro manda: la baraja y el puntero sueltan el arrastre.
        deckRotationBase = orientationAngleOf(topCard.value);
        isDragging.value = false;
        dragSource.value = null;
        pointerX.value = 0;
        pointerY.value = 0;
        clearPendingDeckTap();
        timers.stop('shuffle-charge');
        if (shufflePhase.value === 'charging') shufflePhase.value = 'idle';
      },
      onPreview: (delta) => {
        setOrientationPreview({ scope: 'deck', angle: deckRotationBase + delta });
      },
      onFinish: ({ committed, delta }) => {
        if (committed) {
          // Continúa el sentido del gesto y se asienta en el ángulo que
          // pintará la clase al cambiar `reversed`.
          const endAngle = deckRotationBase + (delta >= 0 ? 180 : -180);
          setOrientationPreview({ scope: 'deck', angle: endAngle, settleMs: ROTATE_SNAP_MS });
          scheduleOrientationPreviewClear(ROTATE_SNAP_MS);
          dispatch('invertTopCard');
          return;
        }
        setOrientationPreview({ scope: 'deck', angle: deckRotationBase, settleMs: ROTATE_RETURN_MS });
        scheduleOrientationPreviewClear(ROTATE_RETURN_MS);
      },
    });

    // Rotación de dos dedos en la tirada (SPEC 40): solo sobre la carta de
    // la posición seleccionada y boca arriba. Compite con el pellizco de
    // SPEC 06; si gana el zoom, se rebasa la base del pellizco para que no
    // haya salto al retomarlo.
    let spreadRotationBase = 0;
    let spreadRotationTarget = null;
    const spreadRotationTracker = createRotationTracker({
      canStart: () => activeScreen.value === 'spreads' && !isDeckBusy.value,
      hitTest: (x, y) => {
        const position = selectedPosition.value;
        if (!position?.card?.faceUp) return null;
        const card = canvasRef.value?.querySelector('.slot.selected .rotated-card');
        if (!card) return null;
        const rect = card.getBoundingClientRect();
        const inside = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
        return inside ? position : null;
      },
      isTargetFaceUp: (position) => position?.card?.faceUp === true,
      onLock: (position) => {
        spreadRotationBase = orientationAngleOf(position.card);
        spreadRotationTarget = position;
        cancelPinch(); // bajo un giro bloqueado el zoom no sigue
        clearPendingTap();
      },
      onPreview: (delta) => {
        setOrientationPreview({
          scope: 'position',
          position: spreadRotationTarget,
          angle: spreadRotationBase + delta,
        });
      },
      // El pellizco retoma desde la distancia actual, sin saltar.
      onYield: () => rebasePinch(),
      onFinish: ({ committed, delta, target }) => {
        // Si la selección cambió a mitad del gesto, no se invierte otra carta.
        const isSameTarget = !!target && selectedPosition.value === target;
        if (!isSameTarget) {
          clearOrientationPreview();
          return;
        }
        if (committed) {
          const endAngle = spreadRotationBase + (delta >= 0 ? 180 : -180);
          setOrientationPreview({
            scope: 'position',
            position: target,
            angle: endAngle,
            settleMs: ROTATE_SNAP_MS,
          });
          scheduleOrientationPreviewClear(ROTATE_SNAP_MS);
          dispatch('invertSelectedCard');
          return;
        }
        setOrientationPreview({
          scope: 'position',
          position: target,
          angle: spreadRotationBase,
          settleMs: ROTATE_RETURN_MS,
        });
        scheduleOrientationPreviewClear(ROTATE_RETURN_MS);
      },
    });

    // Teclado: resuelve la tecla a un comando de la pantalla activa.
    // Ignora eventos ya gestionados, la repeticion, la composicion de IME,
    // los modificadores y los campos editables. Esc es global y no escribe:
    // funciona tambien con el foco en un campo del administrador.
    const onKeyDown = (event) => {
      if (event.defaultPrevented || event.isComposing) return;
      // Cualquier tecla cuenta como actividad (SPEC 57): apaga la pista de
      // inactividad y rearma su cuenta. Las repeticiones también: una tecla
      // mantenida (como la B del barajado) sigue siendo actividad.
      notifyIdleActivity();
      if (event.repeat) return;
      const target = event.target;
      const isField = target && (target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
      // Ctrl/Cmd+C en la tirada: copia la lectura si el foco no esta en un
      // campo y no hay texto seleccionado (si lo hay, manda el copiar
      // nativo). En la baraja y el administrador no hace nada.
      const hasTextSelected = (window.getSelection()?.toString() ?? '') !== '';
      if ((event.ctrlKey || event.metaKey) && !event.altKey &&
          event.code === 'KeyC' && activeScreen.value === 'spreads' &&
          !isField && !hasTextSelected) {
        event.preventDefault();
        clearPendingTap();
        dispatch('copyReading');
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'Escape') {
        // Esc cierra por capas (SPEC 33/41): primero la ayuda, después
        // el administrador, después las descripciones visibles de la
        // tirada y, si no hay nada que cerrar, vuelve a la baraja.
        if (activeScreen.value === 'help') {
          closeHelp();
        } else if (activeScreen.value === 'admin') {
          closeScreen();
        } else if (activeScreen.value === 'spreads') {
          if (spreadsOverlaysVisible.value) hideOverlays();
          else replaceScreen('deck');
        } else if (activeScreen.value === 'deckGrid') {
          if (gridExpandedDeckIndex.value !== null) {
            collapseExpandedCard();
          } else {
            replaceScreen('deck');
          }
        } else {
          hideOverlays(); // baraja: franja y descripcion de la cima
        }
        event.preventDefault();
        return;
      }
      if (isField) return;
      // Enter/Espacio sobre un boton o enlace enfocado: manda la
      // activacion nativa; el teclado no debe colocar o voltear ademas.
      if ((event.code === 'Enter' || event.code === 'NumpadEnter' ||
           event.code === 'Space') &&
          target && target.closest?.('button, a, [role="button"]')) return;
      // Ayuda (SPEC 41): ? y F1 abren la pantalla de ayuda desde
      // cualquier pantalla y la cierran si ya está abierta.
      if (event.key === '?' || event.code === 'F1') {
        event.preventDefault();
        dispatch('toggleHelp');
        return;
      }
      // Numeros (solo en la tirada): seleccionan la posicion 1..10 sin
      // colocar ni voltear. Fuera de rango no hacen nada.
      if (activeScreen.value === 'spreads') {
        const index = DIGIT_INDEX[event.code];
        if (index !== undefined) {
          const position = spread.value.positions[index];
          if (!position) return;
          event.preventDefault();
          dispatch('selectPosition', position);
          return;
        }
      }
      const keyScreen = activeScreen.value === 'deckGrid' &&
          gridExpandedDeckIndex.value !== null
        ? 'deckGridExpanded'
        : activeScreen.value;
      const id = KEYMAPS[keyScreen]?.[event.code];
      if (!id) return;
      // Todo comando de teclado cancela los toques pendientes de su
      // pantalla: si no, un tap a medias dispara 300 ms despues.
      if (activeScreen.value === 'deck') clearPendingDeckTap();
      else if (activeScreen.value === 'spreads') clearPendingTap();
      else if (activeScreen.value === 'deckGrid') clearPendingGridTap();
      event.preventDefault();
      dispatch(id);
    };

    // Teclado (SPEC 39): `B` baraja mientras se mantiene pulsada, igual que
    // el puntero. Al soltar se cierra la fase; si la intención quedó
    // encolada y aún no se ejecutó, se descarta.
    const onKeyUp = (event) => {
      if (event.repeat || event.code !== 'KeyB') return;
      if (queuedIntent && queuedIntent.id === 'shuffleDeck') queuedIntent = null;
      if (isKeyboardShuffleHeld()) stopKeyboardShuffle();
    };

    onMounted(() => {
      // Medimos el ancho real de la carta para calcular el umbral del gesto;
      // lo repetimos al redimensionar la ventana (la carta escala con ella)
      const measureCard = () => {
        cardWidth.value = cardRef.value.offsetWidth;
        cardHeight.value = cardRef.value.offsetHeight;
        viewportHeight.value = window.innerHeight;
      };
      measureCard();
      // Al redimensionar cambian también los límites del contenido de
      // la vista de tiradas: se re-fija el clamp (actúa solo si esa
      // pantalla está visible; si estaba oculta, el watch de
      // activeScreen lo re-fija al entrar)
      const onResize = () => {
        measureCard();
        setGridViewportWidth(window.innerWidth);
        if (activeScreen.value === 'deckGrid') {
          nextTick(() => scrollGridToPage(gridPage.value));
        }
        setPan(pan.value);
        // Un gesto de barajado en curso no sobrevive a un cambio de
        // tamaño: se limpian timers y se vuelve a reposo (SPEC 39)
        resetShuffle();
      };
      window.addEventListener('resize', onResize);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      // Pista de inactividad (SPEC 57): cualquier toque cuenta como
      // actividad. Va en la ventana, no en #app: las capas fijas cubren
      // toda la pantalla pero el contenedor #app es solo una columna
      // central, y un toque en el fondo lateral quedaría fuera de él.
      window.addEventListener('pointerdown', notifyIdleActivity);

      // Barajado (SPEC 39): si la ventana pierde el foco con el gesto
      // activo, se detiene el tick y se cierra el estado. El barajado ya
      // aplicado se conserva: no hay reversión.
      const onWindowBlur = () => {
        stopShuffleGesture(true);
        // Un arrastre interrumpido no debe dejar el puntero desplazado
        isDragging.value = false;
        dragSource.value = null;
        pointerX.value = 0;
        pointerY.value = 0;
        // Un giro interrumpido no debe dejar vista previa ni tracker vivos
        deckRotationTracker.reset();
        spreadRotationTracker.reset();
        clearOrientationPreview();
        // Un toque del grid tampoco sobrevive a la pérdida de foco
        gridTapPointer = null;
        clearPendingGridTap();
      };
      window.addEventListener('blur', onWindowBlur);

      // Prevenir el menú contextual sobre el puntero: en móvil, la
      // pulsación larga del barajado no debe abrirlo
      pointerRef.value.addEventListener('contextmenu', (event) => event.preventDefault());

      // Toques de la pantalla de la baraja (SPEC 14): se escucha en el
      // contenedor para incluir la carta y el puntero que la cubre. El
      // `pointerdown` va en captura: el tracker de rotación (SPEC 40) debe
      // contar el segundo dedo antes del `down` de Interact.
      const appRef = document.getElementById('app');
      appRef.addEventListener('pointerdown', onDeckPointerDown, true);
      appRef.addEventListener('pointermove', onDeckPointerMove);
      appRef.addEventListener('pointerup', onDeckPointerUp);
      appRef.addEventListener('pointercancel', onDeckPointerCancel);
      // Toques de la cuadrícula (SPEC 49): mismo contenedor, pantalla propia.
      appRef.addEventListener('pointerdown', onGridPointerDown, true);
      appRef.addEventListener('pointermove', onGridPointerMove);
      appRef.addEventListener('pointerup', onGridPointerUp);
      appRef.addEventListener('pointercancel', onGridPointerCancel);

      // Inicializamos interact en el elemento del puntero: el puntero y
      // la cima de la carta son los dos arrastrables (SPEC 14)
      const pointerInteract = interact(pointerRef.value);

      // Barajado (SPEC 39): la carga (2000 ms de pulsación sin moverse)
      // arranca al pulsar (evento `down` de interact): el drag no empieza
      // hasta que el puntero se mueve (down→move), así que una pulsación
      // quieta nunca recibiría el `start` del drag. Al cumplirse los 2 s
      // el barajado real ocurre en ese mismo tick y arranca el giro; no
      // hace falta mover. Se limpia al soltar (`up`/`cancel`), que se
      // disparan aunque el drag no llegara a empezar; el `end` del drag
      // repite la limpieza (idempotente).
      pointerInteract
        .on('down', () => {
          // Dos dedos son un giro (SPEC 40): no reiniciar la carga del
          // barajado que el segundo dedo acaba de cancelar.
          if (deckRotationTracker.pointerCount() > 1) return;
          // El puntero toma el control: un keyup de B pendiente ya no debe
          // cerrar este gesto.
          clearKeyboardShuffleHold();
          beginShuffleGesture();
        })
        .on('up cancel', () => {
          // Sin arrastre no habrá `end`: cerramos el gesto aquí. Con
          // arrastre, `shuffling` se conserva hasta que `end` lea
          // `direction` (SPEC 39, orden crítico).
          stopShuffleGesture();
        });

      // Opciones compartidas por los dos arrastrables (SPEC 14): el
      // puntero y la cima de la carta. Sin inercia: al soltar, el gesto
      // termina de inmediato y la transición del elemento anima el
      // regreso. `dragSource` recuerda de dónde nació el gesto.
      const dragOptions = {
        listeners: {
          start(event) {
            // Un giro de dos dedos ya bloqueado manda sobre el arrastre
            // (SPEC 40): el arrastre no debe empezar bajo el gesto.
            if (deckRotationTracker.isActive()) return;
            if (isDragging.value || isIncoming.value || isTurningDeck.value) return; // otra animación o arrastre en curso
            dragSource.value = event.target === pointerRef.value ? 'pointer' : 'card';
            isDragging.value = true;
          },
          move(event) {
            // Mientras el gesto es un giro, el arrastre no mueve nada.
            if (deckRotationTracker.isActive()) return;
            // event.dx y event.dy son la diferencia de movimiento desde el
            // último evento. Los sumamos para que el puntero siga al
            // dedo/ratón sin retardo.
            pointerX.value += event.dx;
            pointerY.value += event.dy;
            // Barajado: superar la tolerancia de vibración (10 px) durante
            // la carga cancela el gesto (el arrastre es un gesto normal).
            // Ya no hay disparo por movimiento: a los 2 s el barajado
            // arranca solo (SPEC 39).
            if (shufflePhase.value === 'charging' &&
                (Math.abs(pointerX.value) > 10 || Math.abs(pointerY.value) > 10)) {
              cancelShuffleCharge(); // el anillo se apaga y encoge
            }
          },
          end(event) {
            // Un giro en curso cierra por su propio `pointerup` (SPEC 40):
            // el `end` de Interact no debe resolver una zona ni un volteo.
            if (deckRotationTracker.isActive()) {
              isDragging.value = false;
              dragSource.value = null;
              pointerX.value = 0;
              pointerY.value = 0;
              return;
            }
            // El origen aún importa para la pista de inactividad (SPEC 57):
            // completar una esquina arrastrando el puntero enseña el gesto
            // que la pista quería enseñar.
            const wasPointerDrag = dragSource.value === 'pointer';
            // El origen del gesto ya no importa: la carta y el puntero
            // vuelven a su estado de reposo al final
            dragSource.value = null;
            // Barajado (SPEC 39): el barajado real ya se aplicó al entrar
            // en `shuffling` y en cada tick de 1 s; soltar solo cierra el
            // gesto, no vuelve a barajar. El `up`/`cancel` de interact ya
            // detuvo el tick; se repite aquí (idempotente).
            haltShuffle();

            // Dirección resuelta al soltar, ANTES de apagar el modo
            // barajado: mientras barajando, direction es null y no se
            // completa ningún gesto de carta
            const gesture = direction.value;

            if (isShuffling.value) exitShuffling();

            // Mientras la cima sale, la carta del fondo entra o la baraja
            // gira, se ignoran los gestos (dura lo que la animación)
            if (isExiting.value || isIncoming.value || isTurningDeck.value) {
              isDragging.value = false;
              pointerX.value = 0;
              pointerY.value = 0;
              return;
            }
            // El gesto se resuelve con la tabla de zonas (SPEC 34): gesto y
            // teclado comparten comando y no hay cadena de condiciones. Sin
            // destello de tecla: la esquina o el lado ya están encendidos
            // mientras se arrastra.
            if (gesture && gesture.strength >= 1) {
              const commandId = gestureCommand(gesture);
              if (commandId) dispatch(commandId, undefined, { flash: false });
              // La esquina completada con el puntero marca el gesto como
              // aprendido: la pista no vuelve en la sesión (SPEC 57).
              if (wasPointerDrag && gesture.kind === 'corner') markIdleHintLearned();
            }
            // En cualquier caso, el puntero vuelve a su posición de
            // reposo, el origen de coordenadas (0, 0).
            isDragging.value = false;
            pointerX.value = 0;
            pointerY.value = 0;
          }
        }
      };

      pointerInteract.draggable(dragOptions);
      // La cima de la carta también se arrastra directamente (SPEC 14):
      // izquierda, derecha y arriba; el puntero se queda en reposo y la
      // barra de debug y la iluminación siguen el gesto
      interact(cardRef.value).draggable(dragOptions);
    });

    return {
      pointerRef,
      cardRef,
      stripRef,
      isTurningDeck,
      stackNoTransition,
      stackTransform,
      pointerX,
      pointerY,
      isDragging,
      dragSource,
      pointerOffsetX,
      pointerOffsetY,
      deck,
      topCard,
      bottomCard,
      underCard,
      previewingIncoming,
      incomingPreviewX,
      previewingReturn,
      incomingReturnY,
      lastPlacedCard,
      isIncoming,
      incomingClipped,
      shufflePhase,
      shuffleEpoch,
      orientationPulse,
      previewFaceStyle,
      isShuffling,
      isShuffleLeaving,
      showIdleHint,
      spread,
      isCrossedPosition,
      isStripCompact,
      stripViewStyle,
      stripSlotStyle,
      showDebugBar,
      showSpreadStripVisible,
      overlaysHidden,
      overlayStatus,
      settingsToggles,
      setSetting,
      reversedCards,
      restoreDefaults,
      storageAvailable,
      spreads,
      selectedSpreadId,
      selectedSpreadJson,
      selectSpread,
      useSelectedSpread,
      spreadIdInput,
      loadSpreadById,
      availableDecks,
      currentDeckId,
      currentDeck,
      selectedDeckId,
      selectedDeckJson,
      selectDeck,
      useSelectedDeck,
      deckIdInput,
      loadDeckById,
      adminError,
      isLoadingResource,
      adminTab,
      backLabel,
      switchAdminTab,
      closeScreen,
      closeHelp,
      resetFromHelp,
      orderFromHelp,
      replaceScreen,
      openAdmin,
      activePosition,
      placedCardCount,
      copyStatus,
      copyButtonHint,
      copyReadingMarkdown,
      debugLine,
      activeScreen,
      gridPage,
      gridPageSize,
      gridPageCount,
      gridCards,
      gridCardsForPage,
      gridMountedPages,
      gridSelectedDeckIndex,
      gridExpandedCard,
      canCutGrid,
      runCutDeck,
      gridScrollerRef,
      onGridScroll,
      helpGlossary: HELP_GLOSSARY,
      helpTitleRef,
      adminTitleRef,
      canvasRef,
      zoom,
      pan,
      onWheel,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      isExiting,
      outgoingCard,
      zoneClass,
      helpButtonClass,
      keyboardHelp,
      gestureHelp,
      helpExtraRows: HELP_EXTRA_ROWS,
      globalKeyRows: GLOBAL_KEY_ROWS,
      docsUrl: DOCS_URL,
      repoUrl: REPO_URL,
      openHelp,
      flipAngle,
      slideX,
      slideY,
      noTransition,
      onTransitionEnd,
      selectedPosition,
      cardDescriptionView,
      positionDescriptionView,
      deckBackImage,
      getCardImageUrl,
      getCardThumbnailUrl
    };
  }
}).mount('#app');
