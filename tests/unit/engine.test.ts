import { describe, expect, it } from 'vitest';
import { createEngine, MAX_DT, type FrameScheduler } from '../../src/playback/engine';

/** Planificateur manuel : chaque appel à tick() exécute la frame en attente. */
function fakeScheduler() {
  let pending: ((ts: number) => void) | null = null;
  let nextId = 1;
  const scheduler: FrameScheduler = {
    request: (cb) => {
      pending = cb;
      return nextId++;
    },
    cancel: () => {
      pending = null;
    },
  };
  return {
    scheduler,
    tick: (ts: number) => {
      const cb = pending;
      pending = null;
      cb?.(ts);
    },
    hasPending: () => pending !== null,
  };
}

function setup() {
  const fake = fakeScheduler();
  const frames: number[] = [];
  let ended = 0;
  const engine = createEngine(
    { onFrame: (t) => frames.push(t), onEnded: () => ended++ },
    fake.scheduler,
  );
  return { fake, frames, engine, ended: () => ended };
}

describe('Moteur de lecture (horloge rAF)', () => {
  it('avance selon le timestamp rAF et la vitesse', () => {
    const { fake, frames, engine } = setup();
    engine.start(0, 10, 2);
    fake.tick(1000); // première frame : dt = 0
    fake.tick(1016);
    fake.tick(1032);
    expect(frames[0]).toBe(0);
    expect(frames[2]).toBeCloseTo(0.064);
  });

  it('plafonne dt pour éviter un saut au retour au premier plan', () => {
    const { fake, frames, engine } = setup();
    engine.start(1, 10, 1);
    fake.tick(0);
    fake.tick(5000);
    expect(frames[1]).toBeCloseTo(1 + MAX_DT);
  });

  it("s'arrête à la durée totale et prévient de la fin", () => {
    const { fake, frames, engine, ended } = setup();
    engine.start(0.99, 1, 1);
    fake.tick(0);
    fake.tick(40);
    expect(frames.at(-1)).toBe(1);
    expect(ended()).toBe(1);
    expect(engine.isRunning()).toBe(false);
    expect(fake.hasPending()).toBe(false);
  });

  it('stop conserve le temps courant, setSpeed change la vitesse en cours', () => {
    const { fake, engine, frames } = setup();
    engine.start(0, 10, 1);
    fake.tick(0);
    fake.tick(20);
    engine.setSpeed(0.5);
    fake.tick(40);
    expect(frames.at(-1)).toBeCloseTo(0.03);
    expect(engine.stop()).toBeCloseTo(0.03);
    expect(engine.isRunning()).toBe(false);
  });
});
