import { describe, expect, it } from 'vitest';
import { addAction, addPlayer, setBallHolder } from '../../src/domain/play';
import { printPages, stepSnapshot } from '../../src/domain/printPages';
import type { Play, Point, Result } from '../../src/domain/types';
import { emptyPlay, player } from './fixtures';

const unwrap = (r: Result<Play>): Play => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const P = (x: number, y: number): Point => ({ x, y });

/** Étape 1 : G dribble. Étape 2 : passe G → SG. Étape 3 : G coupe. */
function system(id: string): Play {
  let play: Play = { ...emptyPlay(), id };
  play = unwrap(addPlayer(play, player('g', 'offense', 'G', P(0.5, 0.85))));
  play = unwrap(addPlayer(play, player('sg', 'offense', 'SG', P(0.1, 0.55))));
  play = unwrap(setBallHolder(play, 'g'));
  const add = (a: Parameters<typeof addAction>[1]) => {
    play = unwrap(addAction(play, a));
  };
  add({ id: 'a1', type: 'move', playerId: 'g', step: 1, path: [P(0.5, 0.85), P(0.6, 0.7)] });
  add({ id: 'a2', type: 'pass', playerId: 'g', toPlayerId: 'sg', step: 2 });
  add({ id: 'a3', type: 'move', playerId: 'g', step: 3, path: [P(0.6, 0.7), P(0.8, 0.4)] });
  return play;
}

describe('PDF : une page par étape', () => {
  it('chaque système donne une page par étape, dans l’ordre du playbook (règle 35)', () => {
    const pages = printPages([system('b'), system('a')]);
    expect(pages.map((p) => [p.play.id, p.step, p.stepCount, p.systemIndex])).toEqual([
      ['b', 1, 3, 0],
      ['b', 2, 3, 0],
      ['b', 3, 3, 0],
      ['a', 1, 3, 1],
      ['a', 2, 3, 1],
      ['a', 3, 3, 1],
    ]);
  });

  it('un système sans action garde une page : le placement de départ', () => {
    const pages = printPages([{ ...emptyPlay(), id: 'vide' }]);
    expect(pages.map((p) => [p.play.id, p.step, p.stepCount])).toEqual([['vide', null, 0]]);
  });

  it('une page montre la situation au début de son étape, avec ses seules actions', () => {
    const play = system('a');
    const third = stepSnapshot(play, 3);
    expect(third.players.map((p) => [p.id, p.start])).toEqual([
      ['g', P(0.6, 0.7)],
      ['sg', P(0.1, 0.55)],
    ]);
    expect(third.holderId).toBe('sg');
    expect(third.actions.map((a) => a.id)).toEqual(['a3']);
    expect(stepSnapshot(play, 1).holderId).toBe('g');
    // L'ardoise n'est jamais modifiée.
    expect(play).toEqual(system('a'));
  });
});
