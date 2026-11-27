import { describe, expect, it } from 'vitest';
import { addAction, addPlayer, setBallHolder } from '../../src/domain/play';
import {
  clampStepView,
  holderInView,
  isActionVisible,
  isViewStepBusy,
  movedBefore,
  positionAtStart,
} from '../../src/domain/stepView';
import type { Play, Point, Result } from '../../src/domain/types';
import { emptyPlay, player } from './fixtures';

const unwrap = (r: Result<Play>): Play => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const P = (x: number, y: number): Point => ({ x, y });

/** Étape 1 : G dribble. Étape 2 : passe G → SG. Étape 3 : G coupe. */
function system(): Play {
  let play = emptyPlay();
  play = unwrap(addPlayer(play, player('g', 'offense', 'G', P(0.5, 0.85))));
  play = unwrap(addPlayer(play, player('sg', 'offense', 'SG', P(0.1, 0.55))));
  play = unwrap(setBallHolder(play, 'g'));
  const path = (a: Point, b: Point) => [a, b];
  play = unwrap(
    addAction(play, {
      id: 'a1',
      type: 'move',
      playerId: 'g',
      step: 1,
      path: path(P(0.5, 0.85), P(0.6, 0.7)),
    }),
  );
  play = unwrap(
    addAction(play, { id: 'a2', type: 'pass', playerId: 'g', toPlayerId: 'sg', step: 2 }),
  );
  play = unwrap(
    addAction(play, {
      id: 'a3',
      type: 'move',
      playerId: 'g',
      step: 3,
      path: path(P(0.6, 0.7), P(0.8, 0.4)),
    }),
  );
  return play;
}

describe('Vue par étape pendant la mise en place', () => {
  it('une étape seule ne montre que ses actions ; « toutes » et « aucune » font ce qu’ils disent', () => {
    const ids = (view: Parameters<typeof isActionVisible>[1]) =>
      system()
        .actions.filter((a) => isActionVisible(a, view))
        .map((a) => a.id);
    expect(ids('all')).toEqual(['a1', 'a2', 'a3']);
    expect(ids(2)).toEqual(['a2']);
    expect(ids('none')).toEqual([]);
    expect(ids(4)).toEqual([]);
  });

  it('montre les joueurs là où ils sont au début de l’étape (règle 10)', () => {
    const play = system();
    expect(movedBefore(play, 1)).toEqual([]);
    expect(movedBefore(play, 3)).toEqual([{ playerId: 'g', at: P(0.6, 0.7) }]);
    expect(movedBefore(play, 4)).toEqual([{ playerId: 'g', at: P(0.8, 0.4) }]);
    expect(positionAtStart(play, 'g', 3)).toEqual(P(0.6, 0.7));
    expect(positionAtStart(play, 'sg', 3)).toEqual(P(0.1, 0.55));
  });

  it('la balle est chez le porteur du début de l’étape', () => {
    const play = system();
    expect(holderInView(play, 2)).toBe('g');
    expect(holderInView(play, 3)).toBe('sg');
  });

  it('reste dans les étapes existantes, plus la prochaine ; sans action, tout est montré', () => {
    const play = system();
    expect(clampStepView(play, 2)).toBe(2);
    expect(clampStepView(play, 4)).toBe(4);
    expect(clampStepView(play, 9)).toBe(4);
    expect(clampStepView(play, 0)).toBe(1);
    expect(clampStepView(play, 'none')).toBe('none');
    expect(clampStepView(emptyPlay(), 3)).toBe('all');
    expect(clampStepView(emptyPlay(), 'none')).toBe('all');
  });

  it('signale une étape déjà prise : une courbe par joueur, une passe (règles 5 et 17)', () => {
    const play = system();
    expect(isViewStepBusy(play, 'move', 'g', 1)).toBe(true);
    expect(isViewStepBusy(play, 'screen', 'sg', 1)).toBe(false);
    expect(isViewStepBusy(play, 'pass', 'sg', 2)).toBe(true);
    expect(isViewStepBusy(play, 'pass', 'sg', 3)).toBe(false);
  });

  it('ne modifie jamais l’ardoise', () => {
    const play = system();
    const copy = structuredClone(play);
    movedBefore(play, 3);
    holderInView(play, 3);
    clampStepView(play, 9);
    expect(play).toEqual(copy);
  });
});
