// Reloj falso determinista para las pruebas de temporizadores y toques.
// Comparte la firma de setTimeout/setInterval para inyectarse en createTimers.

export const createFakeClock = () => {
  let now = 0;
  let nextId = 1;
  const jobs = new Map();

  return {
    schedule(fn, ms) {
      const id = nextId++;
      jobs.set(id, { at: now + ms, fn, interval: null });
      return id;
    },
    cancel(id) { jobs.delete(id); },
    repeat(fn, ms) {
      const id = nextId++;
      jobs.set(id, { at: now + ms, fn, interval: ms });
      return id;
    },
    cancelRepeat(id) { jobs.delete(id); },
    advance(ms) {
      const target = now + ms;
      for (;;) {
        const due = [...jobs.entries()]
          .filter(([, job]) => job.at <= target)
          .sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!due) break;
        const [id, job] = due;
        now = job.at;
        if (job.interval) job.at = now + job.interval;
        else jobs.delete(id);
        job.fn();
      }
      now = target;
    },
    pending: () => jobs.size,
  };
};
