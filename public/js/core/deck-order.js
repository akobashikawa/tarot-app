// Orden de la baraja en juego (SPEC 58/39/29): permutación de Fisher–Yates,
// orientación de las cartas ocultas al barajar y orden de fábrica.
//
// Puro: el azar entra inyectado y ninguna función toca la definición de la
// baraja. La sesión de barajado (SPEC 39) y el arranque de la partida
// (SPEC 58) comparten estas funciones: el gesto y el arranque barajan
// exactamente igual y la orientación solo se escribe al barajar (SPEC 29).

// Fisher–Yates sobre la lista en el sitio. Quien llama pasa la lista a
// permutar (la sesión pasa una copia del subconjunto oculto; el arranque,
// la baraja recién construida). No devuelve nada.
export const shuffleCards = (cards, random = Math.random) => {
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
};

// Resuelve la orientación de las cartas ocultas (SPEC 29): solo toca las
// que están boca abajo —50 % invertidas si la preferencia está activa, todas
// al derecho si no— y las boca arriba conservan su orientación visible.
export const resolveHiddenOrientation = (cards, { reversedCards, random = Math.random }) => {
  for (const card of cards) {
    if (card.faceUp) continue;
    card.reversed = reversedCards ? random() < 0.5 : false;
  }
};

// Orden de fábrica (SPEC 58): copia ordenada por `deckIndex` —la posición
// original de cada carta en la definición— que conserva las referencias y
// con ellas `faceUp`, `reversed` y `deckIndex`, sin mutar la entrada.
export const orderCards = (cards) =>
  [...cards].sort((a, b) => a.deckIndex - b.deckIndex);
