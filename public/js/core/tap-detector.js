// Detector de toques simple/doble (SPEC 07/14/47): una sola máquina para el
// baraja y para la tirada. El objetivo ya viene resuelto por quien conoce el
// DOM; este módulo solo guarda la ventana y decide.
//
// Puro: los temporizadores entran inyectados (`timers`), así que las pruebas
// usan un reloj falso y nunca duermen.

export const TAP_WINDOW_MS = 300;

export const createTapDetector = ({
  timers,
  key,
  windowMs = TAP_WINDOW_MS,
  onSingle,
  onDouble,
  onOther = null,
}) => {
  let pending = null; // { target, context } | null

  const cancel = () => {
    timers.stop(key);
    pending = null;
  };

  return {
    isPending: () => pending !== null,
    pendingTarget: () => pending?.target ?? null,
    cancel,
    register(target, context = null) {
      if (target === null || target === undefined) {
        cancel();
        return;
      }
      if (pending) {
        if (pending.target === target) {
          const context = pending.context;
          cancel();
          onDouble(target, context);
          return;
        }
        if (onOther) onOther(target, pending.target);
      }
      pending = { target, context };
      timers.after(key, windowMs, () => {
        const current = pending;
        pending = null;
        if (current) onSingle(current.target, current.context);
      });
    },
  };
};
