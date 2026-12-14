// Punto de entrada de la aplicación (SPEC 45): arranque de Vue, estado de la
// partida y conexión con la vista. Lo puro vive en js/core/.
import {
  DECK_ID_PATTERN, SPREAD_ID_PATTERN, DEFAULT_DECK_ID, DEFAULT_SPREAD_ID,
  ONBOARDING_DECK_ID, ONBOARDING_SPREAD_ID, PRELOAD_DECK_IDS, PRELOAD_SPREAD_IDS,
  SETTINGS_STORAGE_KEY, DEFAULT_SETTINGS,
} from './core/constants.js';
import { parseDeck } from './core/deck-contract.js';
import { parseSpread } from './core/spread-contract.js';
import {
  CARD_DESCRIPTION_VARIANTS, POSITION_DESCRIPTION_VARIANTS, buildDescriptionVariants,
  preferredDescriptionIndex, getAdjacentDescriptionVariant,
} from './core/descriptions.js';
import {
  isReversed, orientationOf, orientationAngleOf, toggleReversed,
  createRotationTracker, isCrossedPosition, ROTATE_SNAP_MS, ROTATE_RETURN_MS,
} from './core/orientation.js';
import { formatReadingMarkdown } from './core/reading.js';

import { warmImage, failedImageUrls } from './ui/art-cache.js';
import { CardArt, CardBackArt } from './ui/components.js';
import {
  builtInDeck,
  availableDecks,
  loadDeck,
  availableSpreads,
  loadSpread,
  getSpreadDefinition,
  copySpread,
} from './ui/resources.js';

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
  components: { CardArt, CardBackArt },
  setup() {
    // Referencia al elemento DOM del puntero: el único elemento arrastrable
    const pointerRef = ref(null);

    // Referencia al elemento DOM de la carta (para medir su ancho)
    const cardRef = ref(null);

    // Referencia a la franja superior: el doble toque en ella abre la
    // pantalla de tiradas (SPEC 14); solo existe cuando está revelada
    // (SPEC 25).
    const stripRef = ref(null);

    // Preferencias persistentes (SPEC 15): lectura tolerante a errores.
    // `storageAvailable` distingue un localStorage bloqueado de un JSON
    // corrupto; en ambos casos la app sigue con los valores por defecto.
    const storageAvailable = ref(true);
    let storedSettings = { ...DEFAULT_SETTINGS };

    const readSettings = () => {
      const settings = { ...DEFAULT_SETTINGS };
      let raw;
      try {
        raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      } catch (err) {
        storageAvailable.value = false;
        console.warn('No se pudo acceder a localStorage; se usan los valores por defecto.', err);
        return settings;
      }
      if (!raw) return settings;
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (err) {
        console.warn('Las preferencias guardadas no son JSON válido; se usan los valores por defecto.', err);
        return settings;
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        console.warn('Las preferencias guardadas no tienen el formato esperado; se usan los valores por defecto.');
        return settings;
      }
      if (parsed.version !== 1) {
        console.warn(`Versión de preferencias no soportada (${parsed.version}); se usan los valores por defecto.`);
        return settings;
      }
      if (typeof parsed.activeDeckId === 'string' && DECK_ID_PATTERN.test(parsed.activeDeckId)) {
        settings.activeDeckId = parsed.activeDeckId;
      }
      if (typeof parsed.activeSpreadId === 'string' && SPREAD_ID_PATTERN.test(parsed.activeSpreadId)) {
        settings.activeSpreadId = parsed.activeSpreadId;
      }
      if (typeof parsed.showDebugBar === 'boolean') {
        settings.showDebugBar = parsed.showDebugBar;
      }
      if (typeof parsed.showSpreadStrip === 'boolean') {
        settings.showSpreadStrip = parsed.showSpreadStrip;
      }
      if (typeof parsed.showCardDescription === 'boolean') {
        settings.showCardDescription = parsed.showCardDescription;
      }
      if (typeof parsed.showPositionDescription === 'boolean') {
        settings.showPositionDescription = parsed.showPositionDescription;
      }
      if (typeof parsed.reversedCards === 'boolean') {
        settings.reversedCards = parsed.reversedCards;
      }
      return settings;
    };

    // El estado inicial se construye con las preferencias validadas.
    const initialSettings = readSettings();
    storedSettings = { ...initialSettings };

    // Escribe solo los campos que cambian; conserva el resto de la copia
    // leída. Un fallo de cuota o permisos no rompe la app.
    const writeSettings = (patch) => {
      storedSettings = { ...storedSettings, ...patch, version: 1 };
      try {
        window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(storedSettings));
        storageAvailable.value = true;
      } catch (err) {
        storageAvailable.value = false;
        console.warn('No se pudieron guardar las preferencias; los cambios duran solo esta sesión.', err);
      }
    };

    // Restaurar borra la clave y vuelve a la copia por defecto en memoria.
    const clearSettings = () => {
      storedSettings = { ...DEFAULT_SETTINGS };
      try {
        window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
        storageAvailable.value = true;
      } catch (err) {
        storageAvailable.value = false;
        console.warn('No se pudieron borrar las preferencias guardadas.', err);
      }
    };

    // Mazo activo (SPEC 09/12): id del mazo en uso; el estado de juego
    // y las imágenes de sus cartas y de su reverso se derivan de él
    const currentDeckId = ref(builtInDeck.id);
    // Definición del mazo activo; si el id no existe, el primero
    const currentDeck = computed(() =>
      availableDecks.value.find((deck) => deck.id === currentDeckId.value) ?? availableDecks.value[0]);
    // Ruta de la imagen de reverso compartida por todas las cartas
    const deckBackImage = computed(() =>
      currentDeck.value.backImage
        ? `decks/${currentDeck.value.id}/img/${currentDeck.value.backImage}`
        : null);
    // Ruta de la imagen de una carta según el campo `image` de la
    // definición del mazo; null si la carta no declara imagen (la vista
    // cae al símbolo/nombre y al degradado). No se derivan archivos ni
    // se busca por nombre: cada mazo declara sus imágenes (SPEC 12)
    const getCardImageUrl = (card) => {
      if (!card || !card.image) return null;
      return `decks/${currentDeck.value.id}/img/${card.image}`;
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

    // Mazo en juego: copia de las cartas del mazo activo con su orientación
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
    // Carta en la cima del mazo (objeto carta); null con el mazo vacío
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
    let orientationPreviewTimer = null;
    const clearOrientationPreview = () => {
      clearTimeout(orientationPreviewTimer);
      orientationPreviewTimer = null;
      orientationPreview.value = null;
    };
    const setOrientationPreview = ({ scope, position = null, angle, settleMs = 0 }) => {
      clearTimeout(orientationPreviewTimer);
      orientationPreviewTimer = null;
      orientationPreview.value = { scope, position, angle, settleMs };
    };
    const scheduleOrientationPreviewClear = (ms) => {
      clearTimeout(orientationPreviewTimer);
      orientationPreviewTimer = setTimeout(() => {
        orientationPreviewTimer = null;
        orientationPreview.value = null;
      }, ms + 40); // margen para que la transición termine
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

    // Barajado por presión larga (SPEC 39): estado único del gesto.
    // `charging` = pulsado, el anillo crece y se separa. `shuffling` =
    // 2000 ms sin moverse: giro y barajado real, que se repite cada
    // segundo hasta soltar. Los booleanos derivados conservan la API que
    // usan la plantilla y los guards.
    // Tiempos únicos del barajado (SPEC 39): el puntero y la tecla B
    // comparten la carga y la salida, y el giro/tick dura una vuelta.
    const SHUFFLE_CHARGE_MS = 2000;
    const SHUFFLE_TURN_MS = 1000;
    const SHUFFLE_LEAVE_MS = 300;

    // Permutaciones reales del orden (SPEC 39): la plantilla la usa como
    // clave para reiniciar el pulso del borde interior. Solo cuenta que
    // las posiciones cambien; la orientación y el ritual visual no cuentan.
    const shuffleEpoch = ref(0);
    const shufflePhase = ref('idle'); // 'idle' | 'charging' | 'shuffling'
    const isCounting = computed(() => shufflePhase.value === 'charging');
    const isShuffling = computed(() => shufflePhase.value === 'shuffling');
    // Salida visual (SPEC 39, fase 3): 300 ms de juntar, encoger y
    // desvanecer. No es un estado de entrada ni bloquea gestos.
    const isShuffleLeaving = ref(false);
    // Temporizador de la carga (2000 ms); interno, no reactivo
    let armTimer = null;
    // Tick del barajado real mientras se mantiene el gesto (1 s)
    let shuffleTickTimer = null;
    // La tecla B mantiene el barajado mientras se pulsa (emula al
    // puntero). Bandera interna: el keyup no debe cortar un barajado
    // iniciado con el puntero. No reactiva.
    let keyboardShuffleHeld = false;
    // Duración de la salida visual del barajado; no reactivo
    let shuffleLeaveTimer = null;
    // Ranura unica de intencion del teclado (SPEC 31): el ultimo comando
    // encolable que llego con el mazo animando. No es reactiva.
    let queuedIntent = null;

    // Fisher-Yates puro sobre una lista de cartas. Lo usa el barajado
    // protegido para permutar solo el subconjunto de cartas boca abajo.
    const shuffle = (cards) => {
      for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]]; // intercambio in situ
      }
    };

    // Visibilidad de las franjas (SPEC 15): la plantilla la aplica en el
    // paso de ajustes; aquí solo se restaura el valor persistido.
    const showDebugBar = ref(initialSettings.showDebugBar);
    const showSpreadStrip = ref(initialSettings.showSpreadStrip);
    const showCardDescription = ref(initialSettings.showCardDescription);
    const showPositionDescription = ref(initialSettings.showPositionDescription);
    // Cartas invertidas (SPEC 29): preferencia del próximo barajado.
    // Apagada por defecto; no transforma cartas por sí sola.
    const reversedCards = ref(initialSettings.reversedCards);
    const drawReversed = () => Math.random() < 0.5;
    // Resuelve la orientación de las cartas ocultas del mazo. Las que ya
    // están boca arriba conservan su orientación visible, como en un mazo
    // físico; la tirada no se toca porque no forma parte de `cards`.
    const applyDeckOrientation = (cards) => {
      for (const card of cards) {
        if (card.faceUp) continue;
        card.reversed = reversedCards.value ? drawReversed() : false;
      }
    };

    // Barajado protegido (SPEC 39): permuta solo las cartas boca abajo
    // entre sus propias posiciones. Las boca arriba conservan posición y
    // orientación, así que voltear la cima la salva del barajado. Si todas
    // están boca arriba no cambia ninguna: el ritual visual se reproduce
    // igual.
    const shuffleUnprotected = (cards) => {
      const indices = [];
      for (let i = 0; i < cards.length; i++) if (!cards[i].faceUp) indices.push(i);
      if (indices.length < 2) return false;
      const before = indices.map((i) => cards[i]);
      const subset = before.slice();
      shuffle(subset);
      // Un barajado puede devolver el mismo orden: solo es cambio real si
      // alguna carta termina en una posición distinta.
      const changed = subset.some((card, k) => card !== before[k]);
      indices.forEach((idx, k) => { cards[idx] = subset[k]; });
      return changed;
    };

    // Un tick del barajado real: orienta las ocultas y permuta solo ese
    // subconjunto. Se aplica al entrar en `shuffling` y cada segundo.
    // `shuffleEpoch` avanza solo cuando el orden cambia de verdad: es el
    // evento de presentación que enciende el pulso del borde interior.
    const shuffleNow = () => {
      applyDeckOrientation(deck.value);
      if (shuffleUnprotected(deck.value)) shuffleEpoch.value += 1;
    };

    // Tick de 1 s mientras el gesto se mantiene (SPEC 39). El temporizador
    // es interno y no reactivo; `reset`/`restartGame` lo cancelan.
    const stopShuffleTick = () => {
      clearInterval(shuffleTickTimer);
      shuffleTickTimer = null;
    };
    const startShuffleTick = () => {
      stopShuffleTick();
      shuffleTickTimer = setInterval(shuffleNow, SHUFFLE_TURN_MS);
    };

    // Salida visual del barajado (SPEC 39, fase 3): junta los anillos,
    // los encoge y los desvanece durante 300 ms. La fase ya es `idle`:
    // no bloquea gestos ni comandos, y un nuevo `down` la interrumpe.
    const clearShuffleLeave = () => {
      clearTimeout(shuffleLeaveTimer);
      shuffleLeaveTimer = null;
      isShuffleLeaving.value = false;
    };
    const leaveShuffle = () => {
      clearTimeout(shuffleLeaveTimer);
      isShuffleLeaving.value = true;
      shuffleLeaveTimer = setTimeout(() => {
        shuffleLeaveTimer = null;
        isShuffleLeaving.value = false;
      }, SHUFFLE_LEAVE_MS);
    };
    const exitShuffling = () => {
      if (shufflePhase.value !== 'shuffling') return;
      shufflePhase.value = 'idle';
      leaveShuffle();
    };
    // Modo enfoque (SPEC 23): oculta de golpe la franja de tirada y las
    // descripciones sin tocar las preferencias. Efímero, no se persiste.
    const overlaysHidden = ref(false);
    const overlayStatus = ref('');

    // Pestillo de revelado (SPEC 25/30): arranca en false para que la
    // franja y, en el mazo, la descripción de la cima empiecen ocultas.
    // Solo pasa a true, nunca vuelve a false durante la sesión: el ocultar
    // lo lleva overlaysHidden. Efímero: no se persiste y se reinicia al
    // recargar.
    const spreadStripRevealed = ref(false);

    // Alternancia global de overlays (SPEC 23/25/30): si no hay nada
    // visible (modo enfoque activo o franja aún sin revelar en el mazo),
    // muestra lo que sea posible; si hay algo visible, lo oculta. En el
    // mazo, mostrar activa también el revelado de la franja y la
    // descripción. Es el único comando de overlays: lo llaman el tap del
    // puntero y el tap en el fondo de la tirada.
    const overlaysAreHidden = computed(() =>
      overlaysHidden.value ||
      (activeScreen.value === 'deck' && !spreadStripRevealed.value)
    );
    const toggleOverlays = () => {
      if (overlaysAreHidden.value) {
        overlaysHidden.value = false;
        if (activeScreen.value === 'deck') spreadStripRevealed.value = true;
        overlayStatus.value = 'Franjas visibles';
      } else {
        overlaysHidden.value = true;
        overlayStatus.value = 'Franjas ocultas';
      }
    };
    // S muestra (SPEC 33): idempotente; si ya estan visibles, no hace nada.
    // El tap del puntero y el fondo de la tirada siguen llamando al toggle.
    const showOverlays = () => {
      if (overlaysAreHidden.value) toggleOverlays();
    };
    // Esc oculta (SPEC 33): idempotente; si ya estan ocultos, no hace nada.
    const hideOverlays = () => {
      if (!overlaysAreHidden.value) toggleOverlays();
    };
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
    // carta del mazo); null cuando la tirada está completa
    const activePosition = computed(() =>
      spread.value.positions.find((position) => position.card === null) ?? null);

    // Copia de la lectura (SPEC 27): estado efímero del botón y acción
    // explícita. No se persiste nada; el único destino es el portapapeles.
    const placedCardCount = computed(() =>
      spread.value.positions.filter((position) => position.card).length);
    const copyStatus = ref('');
    let copyStatusTimer = null;
    const setCopyStatus = (message) => {
      copyStatus.value = message;
      clearTimeout(copyStatusTimer);
      copyStatusTimer = setTimeout(() => { copyStatus.value = ''; }, 2400);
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
    // el mazo está vacío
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
    // mazo es la inicial y la principal; la de tiradas la cubre, el
    // administrador se apila encima y la ayuda se apila sobre
    // cualquiera. El estado es efímero: no se persiste.
    const screenStack = ref(['deck']); // 'deck' | 'spreads' | 'admin' | 'help'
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
      deck: '← Mazo',
      spreads: '← Tiradas',
      admin: '← Admin',
      help: '← Ayuda',
    }[previousScreen.value] ?? '← Volver'));

    // Título de la ayuda: recibe el foco al entrar para que lectores de
    // pantalla anuncien la pantalla nueva (SPEC 41).
    const helpTitleRef = ref(null);

    // Administrador general (SPEC 15): pestaña activa. La pestaña se
    // recuerda solo durante la sesión; el botón de volver regresa a la
    // pantalla desde la que se abrió.
    const adminTab = ref('decks'); // 'decks' | 'spreads' | 'settings'

    // Filas del administrador (SPEC 15): la del mazo y la de la tirada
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
      pushScreen('help');
    };

    const closeHelp = () => {
      clearPendingDeckTap();
      clearPendingTap();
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

    const switchAdminTab = (tab) => {
      adminTab.value = tab;
      adminError.value = '';
    };

    // Vista de la pantalla de tiradas (SPEC 06): la escala de la vista
    // y su desplazamiento (scroll) en px; recuerdan mientras viva la
    // app y la primera entrada muestra la tirada centrada al 100%
    const zoom = ref(1); // escala de la vista: mínima que encaja, hasta 3
    const pan = ref({ x: 0, y: 0 }); // px, respecto al centro

    // Ajuste pendiente de la vista (SPEC 08): al aplicar una tirada, o
    // al arrancar con una que no es la de tres cartas, la primera
    // entrada a la pantalla debe fijar zoom al mínimo que la encaja y
    // centrarla. Se difiere a la entrada porque con el administrador
    // abierto el lienzo está oculto y no se puede medir.
    const shouldFitView = ref(spread.value.id !== 'three-cards');

    // Referencia al elemento DOM del lienzo (para medir los límites
    // del contenido de la tirada)
    const canvasRef = ref(null);

    // Límites del contenido (la tirada: huecos con sus etiquetas y la
    // carta girada) sin escalar, en px respecto al centro de la vista,
    // medidos del DOM (el transform del lienzo no afecta a offset*, que
    // son métricas de maquetación); null con la pantalla oculta (sin
    // caja visible no hay límites que medir)
    const getSpreadBounds = () => {
      const canvas = canvasRef.value;
      if (!canvas || !canvas.offsetWidth) return null;
      const canvasCenterX = canvas.offsetWidth / 2;
      const canvasCenterY = canvas.offsetHeight / 2;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const slot of canvas.querySelectorAll('.slot')) {
        // El left/top de maquetación del hueco es su CENTRO visual:
        // el translate(-50%, -50%) centra la caja sobre él (offset*
        // ignoran el transform). Límites = centro ± media caja
        const centerX = slot.offsetLeft - canvasCenterX;
        const centerY = slot.offsetTop - canvasCenterY;
        const label = slot.querySelector('.label');
        // Posición girada (SPEC 08): su hueco vacío y su carta se
        // acuestan sobre el centro; el ancho visual es el alto del
        // hueco y el alto visual es el ancho del hueco. Los límites
        // usan esas medidas aunque todavía no haya carta
        const isRotated = slot.classList.contains('crossed');
        const halfWidth = isRotated ? slot.offsetHeight / 2 : slot.offsetWidth / 2;
        const halfHeight = isRotated ? slot.offsetWidth / 2 : slot.offsetHeight / 2;
        // La etiqueta cuelga debajo (normal) o encima (girada): sus
        // límites se miden respecto al centro del hueco
        const labelTop = centerY - slot.offsetHeight / 2 + label.offsetTop;
        const labelBottom = labelTop + label.offsetHeight;
        minX = Math.min(minX, centerX - halfWidth);
        maxX = Math.max(maxX, centerX + halfWidth);
        minY = Math.min(minY, centerY - halfHeight, labelTop);
        maxY = Math.max(maxY, centerY + halfHeight, labelBottom);
      }
      return { minX, maxX, minY, maxY };
    };

    // Fija el desplazamiento de la vista limitándolo a los límites
    // del contenido ampliado: la tirada nunca sale de la vista; si el
    // contenido cabe en un eje, ese eje queda centrado (fijado, el
    // arrastre no lo desplaza)
    const setPan = (nextPan) => {
      const bounds = getSpreadBounds();
      if (!bounds) return; // pantalla oculta: sin límites
      const scale = zoom.value;
      // Límite de un eje: centrado si el contenido cabe; si no, el
      // desplazamiento no deja ver más allá de los bordes del contenido
      const clampAxis = (min, max, size, value) => {
        if (scale * (max - min) <= size) return -scale * (min + max) / 2;
        const lowerBound = size / 2 - scale * max;
        const upperBound = -size / 2 - scale * min;
        return Math.min(upperBound, Math.max(lowerBound, value));
      };
      pan.value = {
        x: clampAxis(bounds.minX, bounds.maxX, innerWidth, nextPan.x),
        y: clampAxis(bounds.minY, bounds.maxY, innerHeight, nextPan.y),
      };
    };

    // Zoom mínimo: el que encaja la tirada completa en la vista (toda
    // ella a la vista), medido de los límites del contenido; con la
    // pantalla oculta (sin contenido medible) se conserva el zoom
    // actual como suelo
    const getMinZoom = () => {
      const bounds = getSpreadBounds();
      if (!bounds) return zoom.value;
      return Math.min(innerWidth / (bounds.maxX - bounds.minX),
                      innerHeight / (bounds.maxY - bounds.minY));
    };

    // Ajusta la vista a la tirada completa (SPEC 08): zoom al mínimo
    // que la encaja, sin pasar del 3×, y desplazamiento centrado.
    // Devuelve false si el lienzo está oculto y no se puede medir, para
    // que el ajuste quede pendiente hasta la entrada a la pantalla
    const fitViewToSpread = () => {
      if (!getSpreadBounds()) return false;
      zoom.value = Math.min(3, getMinZoom());
      setPan({ x: 0, y: 0 });
      return true;
    };

    // Programa el ajuste para después del pintado y de la entrada de la
    // pantalla (el v-show aplica display en el parche, no antes). Un
    // token descarta los ajustes viejos cuando coinciden en el tiempo
    // una entrada y un cambio de tirada: solo el último manda.
    let fitViewToken = 0;
    const scheduleFitView = () => {
      const token = ++fitViewToken;
      nextTick(() => {
        if (token !== fitViewToken) return;
        if (activeScreen.value !== 'spreads') return;
        if (shouldFitView.value && fitViewToSpread()) {
          shouldFitView.value = false;
        } else {
          setPan(pan.value);
        }
      });
    };

    // Escala la vista al nuevo zoom (limitado entre el zoom mínimo y
    // 3×) anclada a un punto de la pantalla (el cursor de la rueda o
    // el punto medio del pellizco): el punto del contenido bajo el
    // ancla sigue bajo el ancla tras el zoom, y el desplazamiento
    // queda limitado (si el contenido cabe, centrado). El transform
    // del lienzo es translate(pan) scale(zoom) con origen
    // en el centro de la vista
    const zoomTo = (nextZoom, anchor) => {
      const scale = Math.min(3, Math.max(getMinZoom(), nextZoom));
      const anchorOffset = { x: anchor.x - innerWidth / 2, y: anchor.y - innerHeight / 2 };
      const ratio = scale / zoom.value;
      const nextPan = {
        x: anchorOffset.x + ratio * (pan.value.x - anchorOffset.x),
        y: anchorOffset.y + ratio * (pan.value.y - anchorOffset.y),
      };
      zoom.value = scale;
      setPan(nextPan);
    };

    // Zoom con la rueda (escritorio): ~10% por tick hacia el cursor;
    // rueda arriba (deltaY < 0) acerca. preventDefault evita el
    // scroll y el zoom de página con Ctrl+rueda
    const onWheel = (event) => {
      event.preventDefault();
      zoomTo(zoom.value * (event.deltaY < 0 ? 1.1 : 1 / 1.1),
              { x: event.clientX, y: event.clientY });
    };

    // Gestos de la vista, atendidos en la pantalla entera (no en el
    // lienzo: su caja visual se encoge al alejar y el tapete quedaría
    // fuera): pellizco de dos dedos (táctil) = zoom anclado al punto
    // medio; arrastre de un puntero (ratón o dedo) = scroll/pan.
    // Punteros activos y estado del pellizco en curso (internos, no
    // reactivos); cada puntero guarda su posición actual, el punto de
    // pulsación, el hueco pulsado (o null sobre el tapete) y si el
    // gesto quedó invalidado como toque (pellizco o arrastre)
    const viewPointers = new Map(); // pointerId → { x, y, startX, startY, slot, isCanceled }
    let pinch = null; // { distancia, zoom } al empezar el pellizco

    // Doble toque en la pantalla de tiradas (SPEC 07): posición del
    // primer toque, a la espera del segundo; el temporizador abre la
    // ventana de ~300 ms (interno, no reactivo)
    const pendingTap = ref(null);
    let doubleTapTimer = null;

    // Limpia el toque pendiente y su ventana (idempotente)
    const clearPendingTap = () => {
      clearTimeout(doubleTapTimer);
      doubleTapTimer = null;
      pendingTap.value = null;
    };

    // Posición actualmente seleccionada (al frente). Un toque simple la
    // activa; al tocar de nuevo la desactiva. El doble toque, tras su
    // acción, también la activa para que la carta quede visible cuando
    // tiene otra encima (SPEC 08: CORAZON/CRUZ).
    const selectedPosition = ref(null);

    // Historial efímero de posiciones colocadas, en orden (SPEC 26).
    // Arriba coloca; abajo devuelve la última. Es reactivo para que la
    // vista previa del gesto abajo siga colocaciones y devoluciones.
    const placementHistory = reactive([]);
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
    // la cima del mazo y en ocupado voltea la carta
    const applyDoubleTap = (position) => {
      // Posición ocupada: alterna dorso ↔ cara; el giro 3D del
      // contenedor (Paso 1) anima el volteo (~0.5 s). La orientación
      // queda guardada en la copia colocada, no en el mazo
      if (position.card) {
        position.card.faceUp = !position.card.faceUp;
        return;
      }
      // Posición vacía: la cima del mazo se coloca tal cual se estaba
      // viendo (cara si estaba boca arriba, dorso si no); con el mazo
      // vacío no hay carta que colocar
      if (deck.value.length === 0) return;
      // Copia de la carta: colocarla y voltearla no mutan la definición
      // del mazo, solo la copia que vive en la tirada (SPEC 12/26)
      position.card = { ...deck.value.shift() };
      placementHistory.push(position);
    };

    // Registra un toque válido: sobre la misma posición que el
    // pendiente, el segundo dentro de la ventana dispara la acción;
    // sobre otra posición (o si no había pendiente), abre la ventana
    const registerTap = (slot) => {
      const position = spread.value.positions[Number(slot.dataset.index)];
      if (!position) return;
      if (pendingTap.value === position) {
        // Doble toque: ejecuta la acción y deja la posición al frente
        // para que quede visible aunque tenga otra carta encima
        clearPendingTap();
        applyDoubleTap(position);
        selectedPosition.value = position;
        return;
      }
      // Al tocar una posición distinta a la pendiente, la selección
      // anterior queda desactivada al instante; el nuevo toque abre la
      // ventana de ~300 ms. Si no llega un segundo toque sobre la
      // misma posición, es un toque simple que alterna el frente de
      // la posición tocada (la activa si no lo estaba, la desactiva si
      // ya lo estaba)
      const wasSelected = selectedPosition.value === position;
      if (pendingTap.value && pendingTap.value !== position) {
        selectedPosition.value = null;
      }
      pendingTap.value = position;
      clearTimeout(doubleTapTimer);
      doubleTapTimer = setTimeout(() => {
        const wasSamePendingTap = pendingTap.value === position;
        pendingTap.value = null;
        doubleTapTimer = null;
        if (wasSamePendingTap) {
          selectedPosition.value = wasSelected ? null : position;
        }
      }, 300);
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

    const onPointerDown = (event) => {
      // Los botones de esquina se quedan con sus punteros y sus clics:
      // ni captura ni gesto (← Mazo, 📋 Copiar y ⚙ Admin, SPEC 08/15/27)
      if (event.target.closest('.back-button, .copy-button, .spreads-actions')) return;
      // Captura del puntero: la pantalla sigue recibiendo sus move/up
      // aunque salga de ella (el táctil ya la tiene implícita, el
      // ratón no)
      event.currentTarget.setPointerCapture(event.pointerId);
      // Punto de pulsación y hueco pulsado (o null sobre el tapete):
      // la base del toque y su doble toque (SPEC 07)
      viewPointers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
        startX: event.clientX,
        startY: event.clientY,
        slot: findSlotAt(event.clientX, event.clientY),
        isCanceled: false,
      });
      // Rotación de dos dedos sobre la carta seleccionada (SPEC 40).
      spreadRotationTracker.begin(event.pointerId, event.clientX, event.clientY);
      if (viewPointers.size === 2) {
        const [firstPointer, secondPointer] = [...viewPointers.values()];
        pinch = {
          distance: Math.hypot(firstPointer.x - secondPointer.x, firstPointer.y - secondPointer.y),
          zoom: zoom.value,
        };
        // Un segundo puntero invalida el toque de todos: un dedo
        // dentro de un pellizco no es un toque
        for (const pointer of viewPointers.values()) pointer.isCanceled = true;
        clearPendingTap();
      } else if (viewPointers.size > 2) {
        pinch = null; // un tercer puntero cancela el pellizco
      }
    };

    const onPointerMove = (event) => {
      if (!viewPointers.has(event.pointerId)) return;
      const previousPointer = viewPointers.get(event.pointerId);
      const dx = event.clientX - previousPointer.x;
      const dy = event.clientY - previousPointer.y;
      previousPointer.x = event.clientX;
      previousPointer.y = event.clientY;
      // Giro vs pellizco: mientras el tracker está armado, el zoom y el
      // pan esperan; si gana el pellizco, `onYield` rebasa su base.
      spreadRotationTracker.move(event.pointerId, event.clientX, event.clientY);
      if (spreadRotationTracker.isActive()) return;
      // Superar la tolerancia de toque (~10 px) convierte el gesto en
      // arrastre (pan): el puntero deja de contar como toque y el
      // pendiente se invalida (SPEC 07)
      if (!previousPointer.isCanceled &&
          Math.hypot(event.clientX - previousPointer.startX, event.clientY - previousPointer.startY) > 10) {
        previousPointer.isCanceled = true;
        clearPendingTap();
      }
      // Pellizco de dos punteros: zoom anclado al punto medio
      if (pinch && viewPointers.size === 2) {
        const [firstPointer, secondPointer] = [...viewPointers.values()];
        const distance = Math.hypot(firstPointer.x - secondPointer.x, firstPointer.y - secondPointer.y);
        const midpoint = { x: (firstPointer.x + secondPointer.x) / 2, y: (firstPointer.y + secondPointer.y) / 2 };
        zoomTo(pinch.zoom * (distance / pinch.distance), midpoint);
        return;
      }
      // Arrastre de un puntero (ratón o dedo): scroll/pan de la
      // vista, limitado a los límites del contenido
      if (viewPointers.size === 1) {
        setPan({
          x: pan.value.x + dx,
          y: pan.value.y + dy,
        });
      }
    };

    const onPointerUp = (event) => {
      // Fin del giro antes de tocar los toques: un giro no es un tap.
      spreadRotationTracker.end(event.pointerId);
      const pointerInfo = viewPointers.get(event.pointerId);
      viewPointers.delete(event.pointerId);
      if (viewPointers.size < 2) pinch = null;
      // Toque válido: soltada sobre un hueco (no sobre el tapete ni
      // el botón de volver), sin superar la tolerancia y sin haber
      // habido más punteros (pellizco); el pointercancel no es una
      // soltada normal
      if (event.type === 'pointerup' && pointerInfo && !pointerInfo.isCanceled &&
          viewPointers.size === 0) {
        if (pointerInfo.slot) registerTap(pointerInfo.slot);
        else toggleOverlays();
      }
    };

    // Al entrar en la pantalla de tiradas se ajusta la vista si hay un
    // ajuste pendiente (SPEC 08: tirada aplicada o default que no es la
    // de tres cartas): zoom al mínimo que encaja la tirada completa y
    // centrada. Sin ajuste pendiente se re-fija el clamp por si la
    // ventana se redimensionó mientras estuvo oculta (sus límites
    // cambiaron): la vista recuerda zoom y scroll salvo que hayan
    // quedado fuera de los límites nuevos
    watch(activeScreen, (screen) => {
      // Al cambiar de pantalla se limpia cualquier toque pendiente
      // (SPEC 07): un toque que cruza de pantalla no forma doble toque
      clearPendingTap();
      // El foco no se queda en un boton de una pantalla que se oculta:
      // si no, Enter/Espacio se cederian a un boton invisible y los
      // atajos dejarian de responder (SPEC 32).
      const focused = document.activeElement;
      if (focused && focused !== document.body) {
        if ((screen !== 'spreads' && focused.closest?.('.spreads-screen')) ||
            (screen !== 'admin' && focused.closest?.('.admin-screen')) ||
            (screen !== 'help' && focused.closest?.('.help-screen'))) {
          focused.blur();
        }
      }
      if (screen === 'spreads') scheduleFitView();
      if (screen === 'help') nextTick(() => helpTitleRef.value?.focus());
    }, { flush: 'post' });

    // Si la tirada cambia con la pantalla visible, el ajuste se hace
    // después de que el DOM pinte los huecos nuevos (flush 'post'):
    // así se mide la tirada nueva y no la anterior; con el
    // administrador o el mazo delante queda pendiente para la entrada
    watch(spread, () => {
      if (activeScreen.value === 'spreads') scheduleFitView();
    }, { flush: 'post' });

    // Salida de la cima al completar un gesto: la carta no regresa
    // con el puntero, sigue su camino hacia afuera de la pantalla por
    // la izquierda (va al fondo del mazo) o por arriba (se coloca en la
    // posición activa de la tirada). Derecha no usa salida: la carta del
    // fondo entra desde la izquierda (SPEC 26).
    const isExiting = ref(false);
    // px, fuera de pantalla: x negativa (izquierda), y negativa (arriba)
    const exitOffset = ref({ x: 0, y: 0 });
    // Entrada de la carta del fondo en el gesto derecha: la nueva cima
    // aparece desde la izquierda y se posa sobre la anterior
    const isIncoming = ref(false);
    const incomingOffset = ref({ x: 0, y: 0 });
    let exitFallbackTimer = null;
    let incomingFallbackTimer = null;
    // Giro del mazo (SPEC 26): rotateY de página con el intercambio de
    // datos en el canto. Efímero y bloqueante mientras dura.
    const isTurningDeck = ref(false);
    const turnAngle = ref(0);
    const stackNoTransition = ref(false);
    let turnToken = 0;
    // Carta de la cima que sale de pantalla: mientras sale, la cara de
    // la saliente renderiza esta carta (la que se estaba viendo) y no
    // la nueva cima (SPEC 12: el estado usa cartas completas)
    const outgoingCard = ref(null);

    // Carta cuya descripción inferior debe mostrarse, o null (SPEC 17).
    // En tiradas exige carta boca arriba; en el mazo usa el faceUp de la
    // propia carta y no flipAngle, y durante la salida mantiene la carta
    // saliente. No se persigue el ciclo del barajado.
    const cardDescriptionCard = computed(() => {
      if (!showCardDescription.value) return null;
      if (activeScreen.value === 'admin' || activeScreen.value === 'help') return null;

      // En el mazo, la descripción de la cima acompaña al revelado de la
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

    // Variantes de la carta (SPEC 22/29): lista derivada de los campos
    // nombrados del JSON. El índice es efímero y arranca en la variante
    // que corresponde a la orientación: «Al derecho» o «Invertida».
    const cardDescriptionVariants = computed(() =>
      buildDescriptionVariants(cardDescriptionCard.value, CARD_DESCRIPTION_VARIANTS));
    const cardDescriptionIndex = ref(0);
    const cardDescriptionVariant = computed(() =>
      cardDescriptionVariants.value[cardDescriptionIndex.value] ?? null);
    const cardDescriptionText = computed(() =>
      cardDescriptionVariant.value?.text ?? '');
    // Etiqueta de la variante actual (SPEC 28): se muestra aunque solo
    // exista una, para saber si se está leyendo la principal, la
    // invertida o los datos extra.
    const cardDescriptionCurrentLabel = computed(() =>
      cardDescriptionVariant.value?.label ?? '');
    const cardDescriptionCount = computed(() => cardDescriptionVariants.value.length);
    const cardDescriptionCanCycle = computed(() => cardDescriptionCount.value > 1);
    const cardDescriptionPreviousLabel = computed(() =>
      getAdjacentDescriptionVariant(cardDescriptionVariants.value, cardDescriptionIndex.value, -1)?.label ?? '');
    const cardDescriptionNextLabel = computed(() =>
      getAdjacentDescriptionVariant(cardDescriptionVariants.value, cardDescriptionIndex.value, 1)?.label ?? '');
    const previousCardDescription = () => {
      const count = cardDescriptionCount.value;
      if (count > 1) {
        cardDescriptionIndex.value = (cardDescriptionIndex.value - 1 + count) % count;
      }
    };
    const nextCardDescription = () => {
      const count = cardDescriptionCount.value;
      if (count > 1) {
        cardDescriptionIndex.value = (cardDescriptionIndex.value + 1) % count;
      }
    };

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
    const positionDescriptionVariants = computed(() =>
      buildDescriptionVariants(positionDescription.value, POSITION_DESCRIPTION_VARIANTS));
    const positionDescriptionIndex = ref(0);
    const positionDescriptionVariant = computed(() =>
      positionDescriptionVariants.value[positionDescriptionIndex.value] ?? null);
    const positionDescriptionText = computed(() =>
      positionDescriptionVariant.value?.text ?? '');
    // En la tirada, "hay algo que ocultar" son las descripciones realmente
    // renderizadas, no overlaysHidden: sin seleccion no hay nada que cerrar
    // aunque el estado diga que los overlays estan visibles (SPEC 33).
    const spreadsOverlaysVisible = computed(() =>
      activeScreen.value === 'spreads' &&
      !overlaysHidden.value &&
      !!(positionDescriptionText.value || cardDescriptionText.value));
    // Etiqueta de la variante actual (SPEC 28): misma regla que la carta,
    // también cuando la posición solo tiene lectura principal.
    const positionDescriptionCurrentLabel = computed(() =>
      positionDescriptionVariant.value?.label ?? '');
    const positionDescriptionCount = computed(() => positionDescriptionVariants.value.length);
    const positionDescriptionCanCycle = computed(() => positionDescriptionCount.value > 1);
    const positionDescriptionPreviousLabel = computed(() =>
      getAdjacentDescriptionVariant(positionDescriptionVariants.value, positionDescriptionIndex.value, -1)?.label ?? '');
    const positionDescriptionNextLabel = computed(() =>
      getAdjacentDescriptionVariant(positionDescriptionVariants.value, positionDescriptionIndex.value, 1)?.label ?? '');
    const previousPositionDescription = () => {
      const count = positionDescriptionCount.value;
      if (count > 1) {
        positionDescriptionIndex.value = (positionDescriptionIndex.value - 1 + count) % count;
      }
    };
    const nextPositionDescription = () => {
      const count = positionDescriptionCount.value;
      if (count > 1) {
        positionDescriptionIndex.value = (positionDescriptionIndex.value + 1) % count;
      }
    };

    const positionDescriptionTitle = computed(() => {
      const position = positionDescription.value;
      if (!position) return '';
      const index = spread.value.positions.indexOf(position) + 1;
      return `${index}. ${position.name}`;
    });

    // La variante visible pertenece al contexto actual: al cambiar de
    // carta, de orientación, de posición o de pantalla se vuelve a la
    // variante que corresponde (SPEC 29: «Invertida» si está invertida).
    const resetCardDescriptionIndex = () => {
      const card = cardDescriptionCard.value;
      cardDescriptionIndex.value = preferredDescriptionIndex(
        cardDescriptionVariants.value,
        orientationOf(card));
    };
    watch(cardDescriptionCard, resetCardDescriptionIndex);
    watch(() => cardDescriptionCard.value?.reversed, resetCardDescriptionIndex);
    watch(positionDescription, () => {
      positionDescriptionIndex.value = 0;
    });
    watch(() => cardDescriptionVariants.value.length, (count) => {
      if (cardDescriptionIndex.value >= count) cardDescriptionIndex.value = 0;
    });
    watch(() => positionDescriptionVariants.value.length, (count) => {
      if (positionDescriptionIndex.value >= count) positionDescriptionIndex.value = 0;
    });

    // Carta que asoma debajo de la cima visible: durante la salida es la
    // nueva cima (la visible es la saliente deslizándose); en reposo y
    // durante el arrastre, la siguiente del mazo
    const underCard = computed(() => (isExiting.value ? topCard.value : nextCard.value));

    // URLs montadas (SPEC 43): paridad exacta con lo que la plantilla
    // pinta, incluido lo montado pero oculto —la siguiente del mazo, las
    // vistas previas de SPEC 26 y la tirada, que sigue montada con
    // `v-show`— porque es lo que el usuario puede ver en el siguiente
    // gesto. El orden es la prioridad de la cola: el dorso se pinta
    // primero y la cima se voltea antes que el resto.
    const collectMountedImageUrls = () => {
      const urls = [];
      const shownTopCard = isExiting.value ? outgoingCard.value : topCard.value;
      [deckBackImage.value,
        getCardImageUrl(shownTopCard),
        getCardImageUrl(underCard.value),
        getCardImageUrl(bottomCard.value),
        getCardImageUrl(lastPlacedCard.value)].forEach((url) => {
        if (url) urls.push(url);
      });
      // Las caras boca abajo de la tirada muestran el dorso, ya incluido
      // arriba; solo las boca arriba añaden su propio arte.
      spread.value.positions.forEach((position) => {
        if (!position.card?.faceUp) return;
        const url = getCardImageUrl(position.card);
        if (url) urls.push(url);
      });
      return [...new Set(urls)];
    };

    // Se recalcula antes de pintar: el calentado arranca en el mismo
    // commit en que cambia el estado. `warmImage` descarta lo ya listo, lo
    // ya pedido y lo fallido, así que repetir URLs no duplica peticiones.
    watch(collectMountedImageUrls, (urls) => urls.forEach(warmImage), {
      immediate: true,
      flush: 'pre',
    });

    // Recuperar la red no condena una carta hasta recargar (SPEC 43): se
    // vacían los fallos y se recalienta lo montado, que es lo que el
    // usuario puede estar viendo.
    const retryFailedImages = () => {
      failedImageUrls.clear();
      collectMountedImageUrls().forEach(warmImage);
    };
    window.addEventListener('online', retryFailedImages);

    // Desactiva la transición un instante para recolocar la cima en el
    // centro sin que se la vea regresar (ya está fuera de pantalla)
    const noTransition = ref(false);

    // Ruta de reinicio explícita del administrador (SPEC 15) y del
    // arranque de tiradas (SPEC 08/13): fija el mazo activo, repone el
    // mazo desde su definición, deja la tirada vacía, reinicia puntero,
    // orientaciones, barajado, toques y animaciones, y deja pendiente el
    // ajuste de la vista al volver a tiradas. No aplica la guardia de
    // partida del arranque: el administrador la usa solo tras una acción
    // válida (confirmada si hay cartas).
    const restartGame = (deckId, spreadId) => {
      currentDeckId.value = deckId;
      const definition = getSpreadDefinition(spreadId);
      clearPendingTap();
      clearPendingDeckTap();
      deckRotationTracker.reset(); // sin giros ni vistas previas de la partida anterior
      spreadRotationTracker.reset();
      clearOrientationPreview();
      orientationPulse.value = null;
      queuedIntent = null; // la partida anterior no deja comandos pendientes
      deckTapPointer = null;
      viewPointers.clear();
      pinch = null;
      clearTimeout(armTimer);
      stopShuffleTick();
      keyboardShuffleHeld = false;
      clearShuffleLeave();
      shufflePhase.value = 'idle';
      selectedPosition.value = null; // la nueva tirada tiene nuevas
      // posiciones: la selección anterior queda sin efecto
      placementHistory.length = 0; // el historial pertenece a la tirada anterior
      deck.value = buildDeck(currentDeck.value);
      pointerX.value = 0;
      pointerY.value = 0;
      dragSource.value = null;
      isDragging.value = false;
      spread.value = copySpread(definition);
      shouldFitView.value = true; // la vista se ajusta a la tirada nueva
      // La cima sale de pantalla solo si había una animación en curso;
      // se recoloca sin transición antes de mostrar la tirada nueva
      noTransition.value = true;
      clearTimeout(exitFallbackTimer);
      clearTimeout(incomingFallbackTimer);
      exitFallbackTimer = null;
      incomingFallbackTimer = null;
      isExiting.value = false;
      isIncoming.value = false;
      incomingOffset.value = { x: 0, y: 0 };
      incomingFromLeft.value = false;
      turnToken++;
      isTurningDeck.value = false;
      turnAngle.value = 0;
      stackNoTransition.value = false;
      exitOffset.value = { x: 0, y: 0 };
      outgoingCard.value = null;
      nextTick(() => {
        if (cardRef.value) void cardRef.value.offsetHeight;
        noTransition.value = false;
      });
    };

    // Cambio de tirada conservando el mazo activo (arranque y uso
    // interno); el administrador usa restartGame con mazo y tirada.
    const changeSpread = (id) => restartGame(currentDeckId.value, id);

    // Restablecer el mazo y la tirada actuales (SPEC 26): mismo mazo y
    // misma tirada activos, sin tocar las preferencias. Solo pregunta si
    // hay algo que perder: cartas colocadas, caras, orden alterado o
    // historial de colocaciones.
    const hasGameStateToLose = () => {
      if (spread.value.positions.some((position) => position.card)) return true;
      if (placementHistory.length) return true;
      if (deck.value.some((card) => card.faceUp)) return true;
      if (deck.value.some(isReversed)) return true;
      return deck.value.some((card, index) => card.deckIndex !== index);
    };
    // Devuelve si el reinicio se completó: los botones que además navegan
    // (el de la ayuda, SPEC 42) necesitan distinguir cancelar de reiniciar.
    const resetGame = () => {
      if (hasGameStateToLose() &&
          !window.confirm('¿Restablecer el mazo y la tirada? Se perderán las cartas colocadas, el orden y las orientaciones actuales.')) {
        return false;
      }
      restartGame(currentDeckId.value, spread.value.id);
      return true;
    };

    // ¿Hay alguna carta colocada? (SPEC 15): las acciones del
    // administrador solo piden confirmación en ese caso.
    const hasPlacedCards = () =>
      spread.value.positions.some((position) => position.card !== null);

    // Activa la tirada seleccionada sin cambiar la default (SPEC 15):
    // reinicia mazo y tirada; pide confirmación solo con cartas.
    const useSelectedSpread = () => {
      const spreadDefinition = selectedSpread.value;
      if (!spreadDefinition || spreadDefinition.id === spread.value.id) return;
      if (hasPlacedCards() &&
          !window.confirm(`¿Usar la tirada «${spreadDefinition.name}»? Se reiniciarán el mazo y la tirada.`)) {
        return;
      }
      restartGame(currentDeckId.value, spreadDefinition.id);
      writeSettings({ activeSpreadId: spreadDefinition.id });
      adminError.value = '';
    };

    // Selecciona una fila de mazo para la vista previa; no activa nada
    const selectDeck = (id) => {
      selectedDeckId.value = id;
      adminError.value = '';
    };

    // Activa el mazo seleccionado (SPEC 15): reinicia mazo y tirada con
    // la definición elegida. Con cartas colocadas pide confirmación y,
    // si se cancela, no toca nada. Solo persiste el id activo.
    const useSelectedDeck = () => {
      const deckDefinition = selectedDeck.value;
      if (!deckDefinition || deckDefinition.id === currentDeckId.value) return;
      if (hasPlacedCards() &&
          !window.confirm(`¿Usar el mazo «${deckDefinition.name}»? Se reiniciarán el mazo y la tirada.`)) {
        return;
      }
      restartGame(deckDefinition.id, spread.value.id);
      writeSettings({ activeDeckId: deckDefinition.id });
      adminError.value = '';
    };

    // Carga decks/<id>/deck.json desde el administrador: registra y
    // selecciona el mazo para la vista previa, sin activarlo. Un id
    // inválido o un fallo se muestran inline y no cambian el mazo activo.
    const loadDeckById = async () => {
      if (isLoadingResource.value) return;
      const id = deckIdInput.value.trim();
      if (!id) {
        adminError.value = 'Escribe un id de mazo.';
        return;
      }
      if (!DECK_ID_PATTERN.test(id)) {
        adminError.value = 'El id del mazo debe usar minúsculas, dígitos y guiones.';
        return;
      }
      adminError.value = '';
      isLoadingResource.value = true;
      try {
        const loadedDeck = await loadDeck(id);
        selectedDeckId.value = loadedDeck.id;
        deckIdInput.value = '';
      } catch (err) {
        const message = `No se pudo cargar el mazo «${id}»: ${err.message}`;
        console.warn(`No se pudo cargar el mazo "${id}" desde el administrador.`, err);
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

    // Interruptores de Ajustes (SPEC 15): aplican el cambio al instante
    // y persisten solo el booleano correspondiente.
    const setShowDebugBar = (value) => {
      showDebugBar.value = value;
      writeSettings({ showDebugBar: value });
    };

    const setShowSpreadStrip = (value) => {
      showSpreadStrip.value = value;
      writeSettings({ showSpreadStrip: value });
    };

    const setShowCardDescription = (value) => {
      showCardDescription.value = value;
      writeSettings({ showCardDescription: value });
    };

    const setShowPositionDescription = (value) => {
      showPositionDescription.value = value;
      writeSettings({ showPositionDescription: value });
    };

    // Cartas invertidas (SPEC 29): solo persiste la preferencia. No toca
    // el mazo ni la tirada; la política se aplica al barajar.
    const setReversedCards = (value) => {
      reversedCards.value = value;
      writeSettings({ reversedCards: value });
    };

    // Restaurar valores por defecto (SPEC 15/20): confirma, borra la
    // clave, vuelve al mazo y la tirada por defecto, restaura la
    // visibilidad por defecto de franjas y descripciones, y reinicia mazo
    // y tirada. Si `rws` no está disponible, usa el mazo incrustado; un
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
          console.warn(`No se pudo cargar el mazo por defecto "${DEFAULT_DECK_ID}" al restaurar; se usa el respaldo.`, err);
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
      clearSettings();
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

    // Activa un mazo ya registrado solo si la partida no fue
    // manipulada: tirada vacía y sin gesto en curso (SPEC 12). Repone
    // el mazo en juego desde la definición para que las cartas vengan
    // del mazo nuevo; el barajado y los volteos nunca tocan la
    // definición, así que el orden arranca completo.
    const activateDeck = (deckDefinition) => {
      const isSpreadEmpty = spread.value.positions.every((position) => position.card === null);
      const isGestureInProgress = isDragging.value || shufflePhase.value !== 'idle' ||
        isExiting.value || isIncoming.value || isTurningDeck.value;
      if (!isSpreadEmpty || isGestureInProgress) return false;
      currentDeckId.value = deckDefinition.id;
      deck.value = buildDeck(currentDeck.value);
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
    const getRequestedDeckId = () => {
      const requestedId = new URLSearchParams(window.location.search).get('deck');
      if (!requestedId) return null;
      if (!DECK_ID_PATTERN.test(requestedId)) {
        console.warn(`?deck="${requestedId}" no es un id válido; se ignora.`);
        return null;
      }
      return requestedId;
    };

    // Id pedido por ?spread=<id> (gancho de desarrollo, SPEC 13): null si
    // falta o si no cumple el patrón (con aviso). El arranque decide la
    // preferencia persistida o el default; la URL no se persiste.
    const getRequestedSpreadId = () => {
      const requestedId = new URLSearchParams(window.location.search).get('spread');
      if (!requestedId) return null;
      if (!SPREAD_ID_PATTERN.test(requestedId)) {
        console.warn(`?spread="${requestedId}" no es un id válido; se ignora.`);
        return null;
      }
      return requestedId;
    };

    // Cadena de ids sin huecos ni duplicados, en orden de preferencia.
    const uniqueIds = (ids) => [...new Set(ids.filter((id) => typeof id === 'string' && id))];

    // Activa un mazo registrado o lo carga y registra. Devuelve true si
    // quedó activo y false si la guardia de partida lo impidió; un error
    // de carga se propaga para probar el siguiente id.
    const activateOrLoadDeck = async (id) => {
      const registeredDeck = availableDecks.value.find((candidateDeck) => candidateDeck.id === id);
      if (registeredDeck) return activateDeck(registeredDeck);
      const loadedDeck = await loadDeck(id);
      return activateDeck(loadedDeck);
    };

    // Igual que el mazo, para una tirada registrada o externa.
    const activateOrLoadSpread = async (id) => {
      const registeredSpread = availableSpreads.value.find((candidateSpread) => candidateSpread.id === id);
      if (registeredSpread) return activateSpread(registeredSpread);
      const loadedSpread = await loadSpread(id);
      return activateSpread(loadedSpread);
    };

    // Arranque del mazo (SPEC 12/15/18): prueba, en orden, el id de la
    // URL, el mazo activo persistido, el default y el onboarding. Un id
    // registrado se activa sin fetch; uno externo se carga, se valida y
    // se registra. Si la guardia impide activar (la partida ya se
    // manipuló), se detiene la cadena; si la carga falla, se prueba el
    // siguiente id.
    const bootDeck = async () => {
      const deckIds = uniqueIds([
        getRequestedDeckId(),
        initialSettings.activeDeckId,
        DEFAULT_DECK_ID,
        ONBOARDING_DECK_ID,
      ]);
      for (const id of deckIds) {
        try {
          if (await activateOrLoadDeck(id)) return;
          return;
        } catch (err) {
          console.warn(`No se pudo cargar el mazo "${id}"; se prueba el siguiente.`, err);
        }
      }
      console.warn(`No se pudo activar ningún mazo de respaldo; se mantiene "${currentDeckId.value}".`);
    };

    // Arranque de la tirada (SPEC 13/15/18/20): misma cadena que el mazo,
    // con la tirada por defecto y el onboarding como respaldos.
    const bootSpread = async () => {
      const spreadIds = uniqueIds([
        getRequestedSpreadId(),
        initialSettings.activeSpreadId,
        DEFAULT_SPREAD_ID,
        ONBOARDING_SPREAD_ID,
      ]);
      for (const id of spreadIds) {
        try {
          if (await activateOrLoadSpread(id)) return;
          return;
        } catch (err) {
          console.warn(`No se pudo cargar la tirada "${id}"; se prueba la siguiente.`, err);
        }
      }
      console.warn(`No se pudo activar ninguna tirada de respaldo; se mantiene "${spread.value.id}".`);
    };

    // El administrador lista los mazos registrados. Si el activo no es el
    // default, se registra `rws` sin activarlo para que aparezca; por
    // file:// no se intenta, para no generar un fetch condenado a fallar.
    const preloadDefaultDeck = async () => {
      if (window.location.protocol === 'file:') return;
      if (currentDeckId.value === DEFAULT_DECK_ID) return;
      if (availableDecks.value.some((candidateDeck) => candidateDeck.id === DEFAULT_DECK_ID)) return;
      try {
        await loadDeck(DEFAULT_DECK_ID);
      } catch (err) {
        console.warn(`No se pudo registrar el mazo por defecto "${DEFAULT_DECK_ID}".`, err);
      }
    };

    // Registra los recursos externos conocidos para que el administrador
    // los ofrezca como opciones, sin activarlos. No hay descubrimiento:
    // las listas son explícitas y solo se cargan por HTTP.
    const preloadAdminResources = async () => {
      if (window.location.protocol === 'file:') return;
      for (const id of PRELOAD_DECK_IDS) {
        if (availableDecks.value.some((candidateDeck) => candidateDeck.id === id)) continue;
        try {
          await loadDeck(id);
        } catch (err) {
          console.warn(`No se pudo registrar el mazo "${id}" para el administrador.`, err);
        }
      }
      for (const id of PRELOAD_SPREAD_IDS) {
        if (availableSpreads.value.some((candidateSpread) => candidateSpread.id === id)) continue;
        try {
          await loadSpread(id);
        } catch (err) {
          console.warn(`No se pudo registrar la tirada "${id}" para el administrador.`, err);
        }
      }
    };

    // Arranque secuenciado (SPEC 15): primero el mazo, después la tirada.
    // Así la tirada reinicia el mazo ya elegido y el registro de recursos
    // para el administrador no altera ninguno de los dos. No se escriben
    // preferencias.
    onMounted(async () => {
      await bootDeck();
      await bootSpread();
      await preloadDefaultDeck();
      await preloadAdminResources();
    });

    // Grados de rotación Y de la carta. 0 = dorso; 180 = cara. La
    // orientación es la de la propia carta (SPEC 26): la cima en reposo y
    // la saliente mientras sale. El gesto abajo ya no interpola aquí.
    const flipAngle = computed(() => {
      // La saliente conserva la orientación que tenía al iniciar la salida
      if (isExiting.value) return outgoingCard.value?.faceUp ? 180 : 0;
      return topCard.value?.faceUp ? 180 : 0;
    });

    // Deslizamiento de la carta: izquierda acompaña al puntero y sale;
    // derecha no mueve la cima (la carta del fondo entra después desde la
    // izquierda); arriba acompaña en Y; abajo mueve el stack entero.
    const slideX = computed(() => {
      if (isIncoming.value) return incomingOffset.value.x;
      if (isExiting.value) return exitOffset.value.x;
      const gesture = direction.value;
      return (gesture && gesture.kind === 'cardinal' && gesture.side === 'left')
        ? pointerX.value : 0;
    });
    const slideY = computed(() => {
      if (isIncoming.value) return incomingOffset.value.y;
      if (isExiting.value) return exitOffset.value.y;
      const gesture = direction.value;
      return (gesture && gesture.kind === 'cardinal' && gesture.side === 'top')
        ? pointerY.value : 0;
    });

    // Vista previa de la carta del fondo (SPEC 26): mientras se arrastra a
    // la derecha, la entrante asoma desde detrás del canto izquierdo y
    // sigue al puntero 1:1, igual que la cima hace en el gesto izquierda.
    // Es solo presentación: el mazo no se toca hasta soltar.
    const INCOMING_GAP = 8; // px para que quede oculta también su sombra
    const rightGesture = computed(() => {
      const gesture = direction.value;
      return !!(gesture && gesture.kind === 'cardinal' && gesture.side === 'right');
    });
    // Con una sola carta, traer el fondo no cambia nada: sin vista previa
    const previewingIncoming = computed(() =>
      isDragging.value && rightGesture.value && deck.value.length > 1);
    // Posición oculta: la carta queda entera fuera de la ventana recortada
    const incomingPreviewHiddenX = computed(() =>
      -((cardWidth.value || window.innerWidth) + INCOMING_GAP));
    // 0 = centrada; negativa = asomando desde la izquierda
    const incomingPreviewX = computed(() => {
      if (!previewingIncoming.value) return incomingPreviewHiddenX.value;
      return Math.min(0, pointerX.value - cardWidth.value - INCOMING_GAP);
    });
    // Durante la entrada desde la izquierda la cima se recorta en la pila
    // para que el relevo con la vista previa no muestre la parte oculta
    const incomingFromLeft = ref(false);
    const incomingClipped = computed(() => isIncoming.value && incomingFromLeft.value);

    // Vista previa de la carta devuelta (SPEC 26): espejo del gesto
    // derecha. La carta llega de la tirada, así que baja desde el borde
    // superior de la pantalla (sin recorte de pila) mientras el mazo
    // desciende para recibirla. Es solo presentación: el mazo y la tirada
    // no se tocan hasta soltar.
    const RETURN_GAP = 40; // px para que quede oculta también su sombra
    const viewportHeight = ref(window.innerHeight);
    const downGesture = computed(() => {
      const gesture = direction.value;
      return !!(gesture && gesture.kind === 'cardinal' && gesture.side === 'bottom');
    });
    // Sin cartas colocadas no hay nada que devolver: sin vista previa
    const previewingReturn = computed(() =>
      isDragging.value && downGesture.value && !!lastPlacedCard.value);
    // La pila queda centrada en la pantalla: separación entre el borde
    // superior de la ventana y el de la pila.
    const stackTopY = computed(() =>
      Math.max(0, (viewportHeight.value - (cardHeight.value || 0)) / 2));
    const incomingReturnHiddenY = computed(() =>
      -((cardHeight.value || viewportHeight.value) + stackTopY.value + RETURN_GAP));
    // 0 = centrada; negativa = bajando desde arriba
    const incomingReturnY = computed(() => {
      if (!previewingReturn.value) return incomingReturnHiddenY.value;
      return Math.min(0, pointerY.value - cardHeight.value - stackTopY.value - RETURN_GAP);
    });

    // Cierre de la salida y de la entrada. Además del transitionend, un
    // temporizador de respaldo evita que la app quede bloqueada si el
    // navegador no dispara la transición (pestaña en segundo plano, etc.).
    const finishExit = () => {
      clearTimeout(exitFallbackTimer);
      exitFallbackTimer = null;
      if (!isExiting.value) return;
      noTransition.value = true;
      isExiting.value = false; // deslizamiento vuelve a 0: recolocada al centro
      nextTick(() => {
        // Fuerza el recálculo de estilos con la transición desactivada
        // para que el regreso al centro no se anime, y luego reactívala
        if (cardRef.value) void cardRef.value.offsetHeight;
        noTransition.value = false;
      });
    };
    const startExit = (offset) => {
      clearTimeout(exitFallbackTimer);
      isExiting.value = true;
      exitOffset.value = offset;
      exitFallbackTimer = setTimeout(finishExit, 650);
    };
    const finishIncoming = () => {
      clearTimeout(incomingFallbackTimer);
      incomingFallbackTimer = null;
      if (!isIncoming.value) return;
      isIncoming.value = false;
      incomingOffset.value = { x: 0, y: 0 };
      incomingFromLeft.value = false;
    };
    const startIncoming = (offset, { fromLeft = false } = {}) => {
      clearTimeout(incomingFallbackTimer);
      isIncoming.value = true;
      incomingFromLeft.value = fromLeft;
      noTransition.value = true;
      incomingOffset.value = offset;
      nextTick(() => {
        if (cardRef.value) void cardRef.value.offsetHeight;
        // Dejar pintar la posición fuera de pantalla antes de activar la
        // transición: si se cambia en el mismo frame, la carta aparece en
        // el centro sin animarse.
        setTimeout(() => {
          noTransition.value = false;
          incomingOffset.value = { x: 0, y: 0 };
        }, 20);
      });
      incomingFallbackTimer = setTimeout(finishIncoming, 700);
    };

    // Acciones de carta del mazo (SPEC 31): el gesto resuelve la direccion
    // y estas funciones ejecutan la accion, de modo que el teclado pueda
    // reutilizarlas. Solo comprueban sus propias precondiciones; los
    // guards de animacion los pone quien las llama.
    const placeTopCard = () => {
      if (!activePosition.value || deck.value.length === 0) return;
      // La cima se coloca en la posicion activa con su propia orientacion
      // (SPEC 26); la carta sale del mazo (no pasa al fondo) y sigue su
      // camino hacia afuera por arriba. Con el mazo agotado no hay carta
      // que colocar (un mazo puede tener menos cartas que posiciones).
      outgoingCard.value = deck.value[0]; // la carta que se coloca
      // Copia de la carta: la tirada guarda su propia copia, sin compartir
      // el objeto de la definicion. La posicion se recuerda para el LIFO.
      const placedPosition = activePosition.value;
      placedPosition.card = { ...deck.value.shift() };
      placementHistory.push(placedPosition);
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
    // Carga de 2 s (crecimiento y separación, sin giro); al cumplirse,
    // permutación real y tick de 1 s mientras el gesto siga activo. La
    // salida de 300 ms la dispara quien lo detiene. Ambos caminos
    // comparten `shuffleNow`, así que respetan las cartas boca arriba.
    // Los timers los cancelan `restartGame`, `resize` y `blur` para no
    // cerrar una partida nueva.
    const beginShuffleGesture = () => {
      clearTimeout(armTimer);
      armTimer = null;
      clearShuffleLeave();
      stopShuffleTick();
      shufflePhase.value = 'charging'; // el anillo aparece y crece
      armTimer = setTimeout(() => {
        armTimer = null;
        // Un toque largo deja de ser un toque: que no alterne los
        // overlays al soltar (SPEC 39)
        if (deckTapPointer) deckTapPointer.isCanceled = true;
        clearPendingDeckTap();
        // El barajado real ocurre en este mismo tick, antes de que el
        // navegador pinte el primer giro (SPEC 39)
        shuffleNow();
        shufflePhase.value = 'shuffling';
        startShuffleTick();
      }, SHUFFLE_CHARGE_MS);
    };

    // Cierre del gesto: sin arrastre no habrá `end`; con arrastre,
    // `shuffling` se conserva hasta que `end` lea `direction` (SPEC 39,
    // orden crítico).
    const stopShuffleGesture = () => {
      clearTimeout(armTimer);
      armTimer = null;
      stopShuffleTick();
      if (isDragging.value) return;
      if (shufflePhase.value === 'shuffling') exitShuffling();
      else shufflePhase.value = 'idle';
    };

    // La tecla B emula al puntero mientras se mantiene pulsada. La bandera
    // evita que un keyup suelto corte un barajado iniciado con el puntero.
    const startKeyboardShuffle = () => {
      if (deck.value.length === 0) return;
      keyboardShuffleHeld = true;
      beginShuffleGesture();
    };
    const stopKeyboardShuffle = () => {
      keyboardShuffleHeld = false;
      stopShuffleGesture();
    };

    // Cuando la cima termina de salir de pantalla, se recoloca en el
    // centro sin transición (es invisible: está fuera de pantalla) para
    // quedar al servicio de la nueva cima. Cuando termina de entrar la
    // carta del fondo o la devuelta, se limpia el estado de entrada.
    const onTransitionEnd = (event) => {
      if (event.propertyName !== 'transform') return;
      if (isIncoming.value) {
        finishIncoming();
        return;
      }
      if (!isExiting.value) return;
      finishExit();
    };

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

    // Mapa de zonas (SPEC 34): única fuente de verdad de lo que hace cada
    // esquina y cada lado. El teclado y el gesto se derivan de aquí.
    const ZONE_COMMANDS = {
      'top-left':     'openSpreadsScreen',
      'top-right':    'toggleHelp',
      'bottom-right': 'turnDeck',
      'bottom-left':  'resetDeckAndSpread',
      top:            'placeTopCard',
      left:           'advanceDeck',
      right:          'bringBottomToTop',
      bottom:         'recallLastPlacedCard',
    };

    // Tecla = posición física: la rejilla QWERTY (Q W E / A S D / Z X C)
    // es la rejilla de zonas de la pantalla. KeyS no es zona: muestra
    // franjas y descripciones.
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

    // Teclas de zona derivadas: el mapa de la pantalla del mazo y el
    // reflejo visual (comando -> zona) no se declaran por separado.
    const DECK_KEYMAP = Object.fromEntries(
      Object.entries(KEY_GRID).map(([code, z]) => [code, ZONE_COMMANDS[z.zone]]));
    const KEY_FEEDBACK = Object.fromEntries(
      Object.entries(KEY_GRID).map(([code, z]) => [ZONE_COMMANDS[z.zone], z]));

    // Zona resuelta de un gesto (esquina o lado) y su comando
    const gestureZone = (g) => !g ? null : g.kind === 'corner' ? g.corner : g.side;
    const gestureCommand = (g) => {
      const zone = gestureZone(g);
      return zone ? ZONE_COMMANDS[zone] ?? null : null;
    };

    // Tono del feedback por comando (SPEC 35): el color sigue al comando,
    // no a la zona. Así el gesto y la tecla del mismo comando coinciden y
    // un remapeo futuro no deja colores mintiendo.
    const COMMAND_TONES = {
      openSpreadsScreen:    'spreads',   // ir a la tirada
      placeTopCard:         'spreads',   // enviar a la tirada
      recallLastPlacedCard: 'spreads',   // traer de la tirada
      advanceDeck:          'deck',      // orden del mazo
      bringBottomToTop:     'deck',
      turnDeck:             'deck',      // voltear el mazo
      invertTopCard:        'deck',      // orientación de la carta
      invertSelectedCard:   'deck',
      resetDeckAndSpread:   'danger',    // destructivo
      toggleHelp:           'help',      // ayuda: gesto, E, ? y F1
    };
    const toneOf = (commandId) => COMMAND_TONES[commandId] ?? null;
    const zoneTone = (gesture) => toneOf(gestureCommand(gesture));

    // Reflejo del atajo de teclado (SPEC 31/34): ilumina durante ~180 ms
    // la misma zona que su gesto, solo en la pantalla del mazo (allí viven
    // las esquinas). En la tirada no hay zonas: si el comando tiene botón,
    // se enciende el botón. Es efímero y solo visual (la capa es
    // aria-hidden). Si hay un gesto en curso, manda el gesto.
    const FLASH_MS = 180;
    const COMMAND_BUTTONS = {
      toggleHelp: 'help-button', // único comando con botón en la tirada
    };
    const flashCorner = ref(null);
    const flashSide = ref(null);
    let flashTimer = null;
    const activeCorner = computed(() => litCorner.value ?? flashCorner.value);
    const activeSide = computed(() => litSide.value ?? flashSide.value);
    const flashZone = (zone, tone) => {
      if (!zone) return;
      clearTimeout(flashTimer);
      flashCorner.value = zone.kind === 'corner' ? { zone: zone.zone, tone } : null;
      flashSide.value = zone.kind === 'side' ? { zone: zone.zone, tone } : null;
      flashTimer = setTimeout(() => {
        flashCorner.value = null;
        flashSide.value = null;
      }, FLASH_MS);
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
    let buttonTimer = null;
    const flashButton = (id) => {
      buttonFlash.value = id;
      clearTimeout(buttonTimer);
      buttonTimer = setTimeout(() => { buttonFlash.value = null; }, FLASH_MS);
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
      else if (activeScreen.value === 'spreads' && COMMAND_BUTTONS[id]) flashButton(id);
    };

    // Transform del stack (SPEC 26/34): la esquina del comando de volteo
    // desplaza el mazo con el puntero sin voltear ni descubrir la
    // siguiente; durante el giro rota en Y alrededor del canto.
    const stackTransform = computed(() => {
      if (isTurningDeck.value) return `rotateY(${turnAngle.value}deg)`;
      const gesture = direction.value;
      if (gesture && gestureCommand(gesture) === 'turnDeck') {
        return `translate(${pointerX.value * 0.25}px, ${pointerY.value * 0.25}px)`;
      }
      if (gesture && gesture.kind === 'cardinal' && gesture.side === 'bottom') {
        return `translate(0, ${pointerY.value * 0.25}px)`;
      }
      return 'translate(0, 0)';
    });

    // Giro del mazo (SPEC 26): gira hasta el canto, intercambia los datos
    // en ese punto y vuelve desde el canto opuesto. Las cartas no quedan
    // de cabeza porque el giro es alrededor del eje vertical.
    const turnDeck = () => {
      if (isTurningDeck.value || isExiting.value || isIncoming.value || isShuffling.value) return;
      const token = ++turnToken;
      isTurningDeck.value = true;
      stackNoTransition.value = false;
      turnAngle.value = 90;
      setTimeout(() => {
        if (token !== turnToken) return;
        // El intercambio (orden y caras) ocurre en el canto, de perfil:
        // la cima también se recoloca sin transición (isTurningDeck la
        // desactiva) para que no quede un segundo volteo visible cuando
        // la pila vuelve de frente. `.next-card` no tiene transición.
        turnDeckOver();
        stackNoTransition.value = true;
        turnAngle.value = -90;
        setTimeout(() => {
          if (token !== turnToken) return;
          stackNoTransition.value = false;
          turnAngle.value = 0;
          setTimeout(() => {
            if (token !== turnToken) return;
            isTurningDeck.value = false;
            turnAngle.value = 0;
          }, 200);
        }, 20);
      }, 200);
    };

    // Visibilidad de la franja (SPEC 25): arranca oculta y se revela con
    // el tap del puntero; la preferencia y el modo enfoque siguen mandando.
    const showSpreadStripVisible = computed(() =>
      showSpreadStrip.value &&
      !overlaysHidden.value &&
      spreadStripRevealed.value
    );

    // Doble toque en la pantalla del mazo (SPEC 14): dos toques breves
    // sobre el mismo objetivo. El primero queda pendiente ~300 ms y el
    // segundo dispara la acción; un toque simple no hace nada. Estado
    // auxiliar, no persistente.
    const pendingDeckTap = ref(null); // 'pointer' | 'card' | 'strip' | null
    let deckTapTimer = null;
    // Toque en curso (interno, no reactivo): punto de partida y si dejó
    // de ser un toque por arrastre o multitáctil
    let deckTapPointer = null; // { id, x, y, isCanceled }

    // Limpia el toque pendiente y su ventana (idempotente)
    const clearPendingDeckTap = () => {
      clearTimeout(deckTapTimer);
      deckTapTimer = null;
      pendingDeckTap.value = null;
    };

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

    // Registra un toque válido: sobre el mismo objetivo que el pendiente
    // dispara la acción; sobre otro (o sin pendiente) abre la ventana
    const registerDeckTap = (target) => {
      if (!target) {
        clearPendingDeckTap();
        return;
      }
      // Toque simple en el puntero: alterna los overlays con el mismo
      // comando que el fondo de la tirada (SPEC 23/30). Se espera la
      // ventana de doble toque para no romper el volteo de la carta: un
      // doble toque sobre el puntero sigue volteando; un toque simple
      // alterna tras ~300 ms.
      if (target === 'pointer') {
        if (isExiting.value || isIncoming.value || isTurningDeck.value || isShuffling.value) return;
        if (pendingDeckTap.value === 'pointer') {
          clearPendingDeckTap();
          applyDeckDoubleTap('card');
          return;
        }
        pendingDeckTap.value = 'pointer';
        clearTimeout(deckTapTimer);
        deckTapTimer = setTimeout(() => {
          pendingDeckTap.value = null;
          deckTapTimer = null;
          toggleOverlays();
        }, 300);
        return;
      }
      if (pendingDeckTap.value === target) {
        clearPendingDeckTap();
        applyDeckDoubleTap(target);
        return;
      }
      pendingDeckTap.value = target;
      clearTimeout(deckTapTimer);
      deckTapTimer = setTimeout(() => {
        pendingDeckTap.value = null;
        deckTapTimer = null;
      }, 300);
    };

    const onDeckPointerDown = (event) => {
      // Solo con la pantalla del mazo activa y el botón principal
      if (activeScreen.value !== 'deck' || event.button !== 0) return;
      // Rotación de dos dedos (SPEC 40): el tracker ve todos los punteros.
      // Va en captura, antes del `down` de Interact, para que el segundo
      // dedo cuente antes de decidir si arranca la carga del barajado.
      deckRotationTracker.begin(event.pointerId, event.clientX, event.clientY);
      if (deckRotationTracker.pointerCount() > 1) {
        // Dos dedos cancelan la carga del barajado: el gesto es un giro.
        clearTimeout(armTimer);
        armTimer = null;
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

    // Cambiar de pantalla descarta el doble toque a medias y cualquier
    // giro en curso (SPEC 40): sin commit fuera de su pantalla.
    watch(activeScreen, () => {
      clearPendingDeckTap();
      deckRotationTracker.reset();
      spreadRotationTracker.reset();
      clearOrientationPreview();
    });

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
    // esquinas y los lados de la pantalla. Las teclas de zona se derivan
    // de ZONE_COMMANDS + KEY_GRID (SPEC 34); el resto se declara aqui.
    const KEYMAPS = {
      deck: {
        ...DECK_KEYMAP,                 // Q W E A D Z X C: zonas de la tabla
        KeyS: 'showOverlays',           // mostrar franjas y descripciones
        KeyB: 'shuffleDeck',            // barajar
        KeyR: 'invertTopCard',          // invertir la cima
        Enter: 'flipTopCard',           // voltear la cima
        NumpadEnter: 'flipTopCard',
        Space: 'flipTopCard',
        ArrowUp: 'placeTopCard',
        ArrowLeft: 'advanceDeck',
        ArrowRight: 'bringBottomToTop',
        ArrowDown: 'recallLastPlacedCard',
      },
      spreads: {
        KeyS: 'showOverlays',           // mostrar descripciones
        KeyQ: 'openDeckScreen',
        KeyE: 'toggleHelp',             // ayuda (esquina superior derecha)
        KeyR: 'invertSelectedCard',     // invertir la carta seleccionada
        KeyN: 'moveSelectionNext',
        KeyP: 'moveSelectionPrevious',
        ArrowRight: 'moveSelectionNext',
        ArrowUp: 'moveSelectionNext',
        ArrowLeft: 'moveSelectionPrevious',
        ArrowDown: 'moveSelectionPrevious',
        Enter: 'confirmSelection',
        NumpadEnter: 'confirmSelection',
        Space: 'confirmSelection',
      },
      admin: {},
      help: {},
    };

    // Glosario breve de la ayuda (SPEC 42). Datos puros: la plantilla
    // pinta un <dl> y el texto no se repite. Los atajos no viven aquí.
    const HELP_GLOSSARY = [
      { term: 'Mazo', definition: 'El conjunto de cartas que se barajan y se pasan de una en una.' },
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

    // Texto legible de cada comando para la pantalla de ayuda.
    const COMMAND_LABELS = {
      openSpreadsScreen: 'Ir a la tirada',
      placeTopCard: 'Colocar la cima en la posición activa',
      flipTopCard: 'Voltear la cima',
      invertTopCard: 'Invertir la cima',
      invertSelectedCard: 'Invertir la carta seleccionada',
      resetDeckAndSpread: 'Restablecer mazo y tirada',
      advanceDeck: 'Pasar la cima al fondo',
      showOverlays: 'Mostrar franjas y descripciones',
      bringBottomToTop: 'Traer la carta del fondo',
      turnDeck: 'Voltear el mazo',
      recallLastPlacedCard: 'Devolver la última carta colocada',
      toggleHelp: 'Abrir o cerrar la ayuda',
      shuffleDeck: 'Barajar',
      openDeckScreen: 'Volver al mazo',
      moveSelectionNext: 'Siguiente posición',
      moveSelectionPrevious: 'Posición anterior',
      confirmSelection: 'Colocar o voltear la posición',
      copyReading: 'Copiar la lectura',
    };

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
      { keys: 'Esc', action: 'Cerrar la ayuda, el administrador o las descripciones; si no hay nada, volver al mazo' },
      { keys: 'Ctrl/Cmd + C', action: 'Copiar la lectura en la tirada' },
    ];

    // Guía completa enlazada desde la ayuda. Ruta relativa: funciona por
    // HTTP y por file://, porque comparte carpeta con index.html.
    const DOCS_URL = './guia.html';

    // Etiqueta de una tecla a partir de su event.code.
    const keyLabel = (code) => {
      if (code.startsWith('Key')) return code.slice(3);
      if (code.startsWith('Digit')) return code.slice(5);
      if (code === 'NumpadEnter') return 'Enter';
      if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
      return {
        ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
        Enter: 'Enter', NumpadEnter: 'Enter', Space: 'Espacio',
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
        action: COMMAND_LABELS[id] ?? id,
        tone: COMMAND_TONES[id] ?? null,
      }));
    };

    // Teclas por pantalla (SPEC 31/41): se generan desde KEYMAPS, así una
    // tecla nueva aparece sin tocar la plantilla de la ayuda.
    const keyboardHelp = computed(() => ({
      deck: groupHelpRows(KEYMAPS.deck, keyLabel),
      spreads: groupHelpRows(KEYMAPS.spreads, keyLabel),
    }));

    // Gestos por comando (SPEC 34/41): misma fuente que las esquinas y
    // los lados iluminados, sin una segunda tabla que mantener.
    const gestureHelp = computed(() =>
      groupHelpRows(ZONE_COMMANDS, (zone) => ZONE_LABELS[zone] ?? zone));

    // Comandos: mismo punto de entrada para el teclado y para cualquier
    // boton futuro. `guarded` exige que el mazo no este animando;
    // `queueable` guarda el ultimo intento para ejecutarlo al quedar libre.
    const commands = {
      placeTopCard:         { run: placeTopCard,          guarded: true,  queueable: true  },
      advanceDeck:          { run: advanceDeckAnimated,   guarded: true,  queueable: true  },
      bringBottomToTop:     { run: bringBottomAnimated,   guarded: true,  queueable: true  },
      recallLastPlacedCard: { run: recallLastPlaced,      guarded: true,  queueable: true  },
      turnDeck:             { run: turnDeck,              guarded: false, queueable: false },
      flipTopCard:          { run: flipTopCard,           guarded: true,  queueable: false },
      invertTopCard:        { run: () => toggleCardOrientation(topCard.value, { scope: 'deck' }),
                              guarded: true,  queueable: false },
      invertSelectedCard:   { run: () => toggleCardOrientation(selectedPosition.value?.card, {
                                scope: 'position',
                                position: selectedPosition.value,
                              }),
                              guarded: false, queueable: false },
      shuffleDeck:          { run: startKeyboardShuffle, guarded: true,  queueable: true  },
      resetDeckAndSpread:   { run: resetGame,             guarded: true,  queueable: false },
      openSpreadsScreen:    { run: () => pushScreen('spreads'), guarded: true,  queueable: false },
      openDeckScreen:       { run: () => replaceScreen('deck'), guarded: false, queueable: false },
      toggleHelp:           { run: () => (activeScreen.value === 'help' ? closeHelp() : openHelp()),
                              guarded: false, queueable: false },
      showOverlays:         { run: showOverlays,          guarded: false, queueable: false },
      copyReading:          { run: copyReadingMarkdown,   guarded: false, queueable: false },
      // Tirada
      selectPosition:        { run: selectPosition,          guarded: false, queueable: false },
      moveSelectionNext:     { run: () => moveSelection(1),  guarded: false, queueable: false },
      moveSelectionPrevious: { run: () => moveSelection(-1), guarded: false, queueable: false },
      confirmSelection:      { run: confirmSelection,        guarded: false, queueable: false },
    };

    // El mazo esta en una animacion bloqueante: salida, entrada, giro o
    // barajado. Centraliza el guard que antes estaba repetido.
    const isDeckBusy = computed(() =>
      isExiting.value || isIncoming.value || isTurningDeck.value || isShuffling.value);

    // Punto unico de entrada: si el comando esta guardado y el mazo esta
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
      // se descarta por estar el mazo animando) y depende de la pantalla:
      // zona en el mazo, botón en la tirada (SPEC 34).
      if (flash) flashFeedback(id);
      command.run(payload);
    };

    // Al quedar libre el mazo, se ejecuta la intencion encolada.
    watch(isDeckBusy, (busy) => {
      if (busy || !queuedIntent) return;
      const intent = queuedIntent;
      queuedIntent = null;
      dispatch(intent.id, intent.payload);
    });

    // Rotación de dos dedos en el mazo (SPEC 40): el tracker es puro; aquí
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
        // El giro manda: el mazo y el puntero sueltan el arrastre.
        deckRotationBase = orientationAngleOf(topCard.value);
        isDragging.value = false;
        dragSource.value = null;
        pointerX.value = 0;
        pointerY.value = 0;
        clearPendingDeckTap();
        clearTimeout(armTimer);
        armTimer = null;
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
        pinch = null; // bajo un giro bloqueado el zoom no sigue
        clearPendingTap();
      },
      onPreview: (delta) => {
        setOrientationPreview({
          scope: 'position',
          position: spreadRotationTarget,
          angle: spreadRotationBase + delta,
        });
      },
      onYield: () => {
        // El pellizco retoma desde la distancia actual, sin saltar.
        const [first, second] = [...viewPointers.values()];
        if (!first || !second) return;
        pinch = {
          distance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
          zoom: zoom.value,
        };
      },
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
      if (event.defaultPrevented || event.repeat || event.isComposing) return;
      const target = event.target;
      const isField = target && (target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
      // Ctrl/Cmd+C en la tirada: copia la lectura si el foco no esta en un
      // campo y no hay texto seleccionado (si lo hay, manda el copiar
      // nativo). En el mazo y el administrador no hace nada.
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
        // tirada y, si no hay nada que cerrar, vuelve al mazo.
        if (activeScreen.value === 'help') {
          closeHelp();
        } else if (activeScreen.value === 'admin') {
          closeScreen();
        } else if (activeScreen.value === 'spreads') {
          if (spreadsOverlaysVisible.value) hideOverlays();
          else replaceScreen('deck');
        } else {
          hideOverlays(); // mazo: franja y descripcion de la cima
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
      const id = KEYMAPS[activeScreen.value]?.[event.code];
      if (!id) return;
      // Todo comando de teclado cancela los toques pendientes de su
      // pantalla: si no, un tap a medias dispara 300 ms despues.
      if (activeScreen.value === 'deck') clearPendingDeckTap();
      else if (activeScreen.value === 'spreads') clearPendingTap();
      event.preventDefault();
      dispatch(id);
    };

    // Teclado (SPEC 39): `B` baraja mientras se mantiene pulsada, igual que
    // el puntero. Al soltar se cierra la fase; si la intención quedó
    // encolada y aún no se ejecutó, se descarta.
    const onKeyUp = (event) => {
      if (event.repeat || event.code !== 'KeyB') return;
      if (queuedIntent && queuedIntent.id === 'shuffleDeck') queuedIntent = null;
      if (keyboardShuffleHeld) stopKeyboardShuffle();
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
        setPan(pan.value);
        // Un gesto de barajado en curso no sobrevive a un cambio de
        // tamaño: se limpian timers y se vuelve a reposo (SPEC 39)
        clearTimeout(armTimer);
        armTimer = null;
        stopShuffleTick();
        keyboardShuffleHeld = false;
        clearShuffleLeave();
        shufflePhase.value = 'idle';
      };
      window.addEventListener('resize', onResize);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);

      // Barajado (SPEC 39): si la ventana pierde el foco con el gesto
      // activo, se detiene el tick y se cierra el estado. El barajado ya
      // aplicado se conserva: no hay reversión.
      const onWindowBlur = () => {
        clearTimeout(armTimer);
        armTimer = null;
        stopShuffleTick();
        keyboardShuffleHeld = false;
        if (shufflePhase.value === 'shuffling') exitShuffling();
        else shufflePhase.value = 'idle';
        // Un arrastre interrumpido no debe dejar el puntero desplazado
        isDragging.value = false;
        dragSource.value = null;
        pointerX.value = 0;
        pointerY.value = 0;
        // Un giro interrumpido no debe dejar vista previa ni tracker vivos
        deckRotationTracker.reset();
        spreadRotationTracker.reset();
        clearOrientationPreview();
      };
      window.addEventListener('blur', onWindowBlur);

      // Prevenir el menú contextual sobre el puntero: en móvil, la
      // pulsación larga del barajado no debe abrirlo
      pointerRef.value.addEventListener('contextmenu', (event) => event.preventDefault());

      // Toques de la pantalla del mazo (SPEC 14): se escucha en el
      // contenedor para incluir la carta y el puntero que la cubre. El
      // `pointerdown` va en captura: el tracker de rotación (SPEC 40) debe
      // contar el segundo dedo antes del `down` de Interact.
      const appRef = document.getElementById('app');
      appRef.addEventListener('pointerdown', onDeckPointerDown, true);
      appRef.addEventListener('pointermove', onDeckPointerMove);
      appRef.addEventListener('pointerup', onDeckPointerUp);
      appRef.addEventListener('pointercancel', onDeckPointerCancel);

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
          keyboardShuffleHeld = false;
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
              clearTimeout(armTimer);
              armTimer = null;
              shufflePhase.value = 'idle'; // el anillo se apaga y encoge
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
            // El origen del gesto ya no importa: la carta y el puntero
            // vuelven a su estado de reposo al final
            dragSource.value = null;
            // Barajado (SPEC 39): el barajado real ya se aplicó al entrar
            // en `shuffling` y en cada tick de 1 s; soltar solo cierra el
            // gesto, no vuelve a barajar. El `up`/`cancel` de interact ya
            // detuvo el tick; se repite aquí (idempotente).
            clearTimeout(armTimer);
            armTimer = null;
            stopShuffleTick();

            // Dirección resuelta al soltar, ANTES de apagar el modo
            // barajado: mientras barajando, direction es null y no se
            // completa ningún gesto de carta
            const gesture = direction.value;

            if (isShuffling.value) exitShuffling();

            // Mientras la cima sale, la carta del fondo entra o el mazo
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
      coordinateX,
      coordinateY,
      deck,
      topCard,
      nextCard,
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
      isCounting,
      isShuffling,
      isShuffleLeaving,
      spread,
      changeSpread,
      isCrossedPosition,
      isStripCompact,
      stripViewStyle,
      stripSlotStyle,
      showDebugBar,
      showSpreadStrip,
      showSpreadStripVisible,
      showCardDescription,
      showPositionDescription,
      overlaysHidden,
      overlayStatus,
      setShowDebugBar,
      setShowSpreadStrip,
      setShowCardDescription,
      setShowPositionDescription,
      reversedCards,
      setReversedCards,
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
      replaceScreen,
      openAdmin,
      activePosition,
      placedCardCount,
      copyStatus,
      copyButtonHint,
      copyReadingMarkdown,
      spreadStatus,
      debugLine,
      activeScreen,
      helpGlossary: HELP_GLOSSARY,
      helpTitleRef,
      canvasRef,
      zoom,
      pan,
      onWheel,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      isExiting,
      outgoingCard,
      direction,
      litSide,
      litCorner,
      activeSide,
      activeCorner,
      zoneClass,
      buttonFlash,
      helpButtonClass,
      keyboardHelp,
      gestureHelp,
      helpExtraRows: HELP_EXTRA_ROWS,
      globalKeyRows: GLOBAL_KEY_ROWS,
      docsUrl: DOCS_URL,
      openHelp,
      flipAngle,
      slideX,
      slideY,
      noTransition,
      onTransitionEnd,
      selectedPosition,
      cardDescriptionCard,
      cardDescriptionText,
      cardDescriptionCurrentLabel,
      cardDescriptionCanCycle,
      cardDescriptionPreviousLabel,
      cardDescriptionNextLabel,
      previousCardDescription,
      nextCardDescription,
      positionDescription,
      positionDescriptionText,
      positionDescriptionCurrentLabel,
      positionDescriptionTitle,
      positionDescriptionCanCycle,
      positionDescriptionPreviousLabel,
      positionDescriptionNextLabel,
      previousPositionDescription,
      nextPositionDescription,
      deckBackImage,
      getCardImageUrl
    };
  }
}).mount('#app');
