import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTimers } from '../public/js/core/timers.js';

const createFakeClock = () => {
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

const setup = () => {
  const clock = createFakeClock();
  const timers = createTimers({
    schedule: clock.schedule,
    cancel: clock.cancel,
    repeat: clock.repeat,
    cancelRepeat: clock.cancelRepeat,
  });
  return { clock, timers };
};

test('after dispara una sola vez y se desregistra', () => {
  const { clock, timers } = setup();
  let calls = 0;
  timers.after('uno', 100, () => { calls += 1; });
  clock.advance(99);
  assert.equal(calls, 0);
  clock.advance(1);
  assert.equal(calls, 1);
  assert.equal(timers.has('uno'), false);
  clock.advance(1000);
  assert.equal(calls, 1);
});

test('after con la misma clave sustituye al anterior', () => {
  const { clock, timers } = setup();
  const seen = [];
  timers.after('uno', 100, () => seen.push('viejo'));
  clock.advance(50);
  timers.after('uno', 100, () => seen.push('nuevo'));
  clock.advance(100);
  assert.deepEqual(seen, ['nuevo']);
  assert.equal(timers.size(), 0);
});

test('stop cancela y devuelve si había algo', () => {
  const { clock, timers } = setup();
  let calls = 0;
  timers.after('uno', 100, () => { calls += 1; });
  assert.equal(timers.stop('uno'), true);
  assert.equal(timers.stop('uno'), false);
  clock.advance(200);
  assert.equal(calls, 0);
  assert.equal(timers.size(), 0);
});

test('stopAll vacía tiempos e intervalos', () => {
  const { clock, timers } = setup();
  let calls = 0;
  timers.after('uno', 100, () => { calls += 1; });
  timers.every('dos', 50, () => { calls += 1; });
  timers.stopAll();
  assert.equal(timers.size(), 0);
  clock.advance(200);
  assert.equal(calls, 0);
});

test('every se repite hasta que se detiene', () => {
  const { clock, timers } = setup();
  let ticks = 0;
  timers.every('tick', 100, () => { ticks += 1; });
  clock.advance(350);
  assert.equal(ticks, 3);
  assert.equal(timers.stop('tick'), true);
  clock.advance(500);
  assert.equal(ticks, 3);
});

test('after y every comparten clave sin pisarse mal', () => {
  const { clock, timers } = setup();
  const seen = [];
  timers.every('x', 100, () => seen.push('tick'));
  timers.after('x', 100, () => seen.push('after'));
  clock.advance(300);
  assert.deepEqual(seen, ['after']);
  assert.equal(timers.size(), 0);
});

test('el callback puede programar otro temporizador', () => {
  const { clock, timers } = setup();
  const seen = [];
  timers.after('primero', 100, () => {
    seen.push('primero');
    timers.after('segundo', 50, () => seen.push('segundo'));
  });
  clock.advance(150);
  assert.deepEqual(seen, ['primero', 'segundo']);
});

test('has y size reflejan el estado', () => {
  const { clock, timers } = setup();
  assert.equal(timers.has('nada'), false);
  timers.after('a', 10, () => {});
  timers.every('b', 10, () => {});
  assert.equal(timers.has('a'), true);
  assert.equal(timers.size(), 2);
  clock.advance(10);
  assert.equal(timers.has('a'), false);
  assert.equal(timers.size(), 1);
  timers.stopAll();
  assert.equal(timers.size(), 0);
});
