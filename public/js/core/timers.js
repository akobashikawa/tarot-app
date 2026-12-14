// Temporizadores con dueño (SPEC 47): una bolsa con clave por efecto, para
// que cada animación, gesto o aviso tenga un único punto de cancelación y el
// reinicio pueda vaciarla entera.
//
// Puro: el reloj entra inyectado (`schedule`/`cancel`/`repeat`), así que las
// pruebas usan un reloj falso y nunca duermen.

export const createTimers = ({
  schedule = setTimeout,
  cancel = clearTimeout,
  repeat = setInterval,
  cancelRepeat = clearInterval,
} = {}) => {
  const pending = new Map(); // key -> { handle, repeating }

  const stop = (key) => {
    const entry = pending.get(key);
    if (!entry) return false;
    (entry.repeating ? cancelRepeat : cancel)(entry.handle);
    pending.delete(key);
    return true;
  };

  return {
    after(key, ms, run) {
      stop(key);
      const handle = schedule(() => {
        pending.delete(key);
        run();
      }, ms);
      pending.set(key, { handle, repeating: false });
    },
    every(key, ms, run) {
      stop(key);
      const handle = repeat(run, ms);
      pending.set(key, { handle, repeating: true });
    },
    stop,
    stopAll() {
      for (const key of [...pending.keys()]) stop(key);
    },
    has: (key) => pending.has(key),
    size: () => pending.size,
  };
};
