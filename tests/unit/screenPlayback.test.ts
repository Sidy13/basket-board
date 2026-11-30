import { describe, expect, it } from 'vitest';
import { addAction, addPlayer, setBallHolder, setScreenBarAngle } from '../../src/domain/play';
import { buildTimeline, cursorAt, DEFAULT_PLAYBACK_OPTIONS } from '../../src/domain/timeline';
import type { Play, Point, Result } from '../../src/domain/types';
import { actionShape, PLAYBACK_BAR_WIDTH } from '../../src/rendering/actionShapes';
import { TOKEN_RADIUS, toMeters } from '../../src/rendering/coords';
import { emptyPlay, player } from './fixtures';

const unwrap = (r: Result<Play>): Play => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const P = (x: number, y: number): Point => ({ x, y });
const { screenHold, pauseBetweenSteps, passDuration } = DEFAULT_PLAYBACK_OPTIONS;

/** Étape 1 : écran. Étape 2 : déplacement. Étape 3 : écran et passe. Étape 4 : déplacement. */
function system(): Play {
  let play = emptyPlay();
  play = unwrap(addPlayer(play, player('g', 'offense', 'G', P(0.4, 0.85))));
  play = unwrap(addPlayer(play, player('sg', 'offense', 'SG', P(0.1, 0.5))));
  play = unwrap(addPlayer(play, player('c', 'offense', 'C', P(0.85, 0.35))));
  play = unwrap(setBallHolder(play, 'g'));
  const add = (a: Parameters<typeof addAction>[1]) => {
    play = unwrap(addAction(play, a));
  };
  add({ id: 's1', type: 'screen', playerId: 'c', step: 1, path: [P(0.85, 0.35), P(0.7, 0.6)] });
  add({ id: 'm2', type: 'move', playerId: 'sg', step: 2, path: [P(0.1, 0.5), P(0.15, 0.3)] });
  add({ id: 's3', type: 'screen', playerId: 'c', step: 3, path: [P(0.7, 0.6), P(0.5, 0.5)] });
  add({ id: 'p3', type: 'pass', playerId: 'g', toPlayerId: 'sg', step: 3 });
  add({ id: 'm4', type: 'move', playerId: 'c', step: 4, path: [P(0.5, 0.5), P(0.5, 0.2)] });
  return play;
}

describe('Un écran reste lisible pendant la lecture (une seule étape affichée)', () => {
  it('après un écran, la barre reste affichée assez longtemps avant l’étape suivante', () => {
    const [s1, s2, s3, s4] = buildTimeline(system()).stepBounds;
    // Étape 1 : de la fin de la courbe au début de l'étape 2.
    expect(s2!.tStart - s1!.phaseAEnd).toBeCloseTo(screenHold);
    // Sans écran : le temps mort habituel.
    expect(s3!.tStart - s2!.tEnd).toBeCloseTo(pauseBetweenSteps);
    // Avec une passe, son vol compte déjà : on ne complète que ce qui manque.
    expect(s4!.tStart - s3!.phaseAEnd).toBeCloseTo(
      Math.max(screenHold, passDuration + pauseBetweenSteps),
    );
    const tl = buildTimeline(system());
    expect(cursorAt(tl, s2!.tStart - 0.01)).toMatchObject({ step: 1, phase: 'done' });
    expect(screenHold).toBeGreaterThanOrEqual(0.8);
  });

  it('en lecture, la barre dépasse nettement du jeton du poseur, quelle que soit son orientation', () => {
    for (const angle of [0, 40, 90]) {
      const play = unwrap(setScreenBarAngle(system(), 's1', angle));
      const action = play.actions.find((a) => a.id === 's1')!;
      const bar = actionShape(play, action, 'half', PLAYBACK_BAR_WIDTH)!.bar!;
      const tip = toMeters(P(0.7, 0.6), 'half');
      for (const end of bar) {
        expect(Math.hypot(end.x - tip.x, end.y - tip.y)).toBeGreaterThan(TOKEN_RADIUS + 0.25);
      }
    }
  });
});
