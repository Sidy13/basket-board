import { describe, expect, it } from 'vitest';
import { addAction, addPlayer, removeActions, setActionsStep } from '../../src/domain/play';
import { toggleSelection } from '../../src/domain/selection';
import {
  isPathAction,
  type Action,
  type Play,
  type Point,
  type Result,
} from '../../src/domain/types';
import { emptyPlay, player } from './fixtures';

const unwrap = (r: Result<Play>): Play => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const P = (x: number, y: number): Point => ({ x, y });
const move = (id: string, playerId: string, step: number, from: Point, to: Point): Action => ({
  id,
  type: 'move',
  playerId,
  step,
  path: [from, to],
});

/** Étape 1 : G et SG. Étape 2 : F. Étape 3 : G. */
function system(): Play {
  let play = emptyPlay();
  play = unwrap(addPlayer(play, player('g', 'offense', 'G', P(0.5, 0.8))));
  play = unwrap(addPlayer(play, player('sg', 'offense', 'SG', P(0.1, 0.5))));
  play = unwrap(addPlayer(play, player('f', 'offense', 'F', P(0.9, 0.5))));
  play = unwrap(addAction(play, move('g1', 'g', 1, P(0.5, 0.8), P(0.5, 0.7))));
  play = unwrap(addAction(play, move('sg1', 'sg', 1, P(0.1, 0.5), P(0.2, 0.4))));
  play = unwrap(addAction(play, move('f2', 'f', 2, P(0.9, 0.5), P(0.8, 0.4))));
  play = unwrap(addAction(play, move('g3', 'g', 3, P(0.5, 0.7), P(0.4, 0.5))));
  return play;
}
const steps = (play: Play) => Object.fromEntries(play.actions.map((a) => [a.id, a.step]));

describe('Plusieurs actions d’une même étape', () => {
  it('les change d’étape ensemble, sans renumérotation intermédiaire (règle 13)', () => {
    const play = unwrap(setActionsStep(system(), ['g1', 'sg1'], 4));
    // Une par une, la première aurait vidé puis renuméroté les étapes en cours de route.
    expect(steps(play)).toEqual({ f2: 1, g3: 2, g1: 3, sg1: 3 });
    // Les courbes restent raccrochées (règle 10).
    const g1 = play.actions.find((a) => a.id === 'g1')!;
    expect(isPathAction(g1) && g1.path[0]).toEqual(P(0.4, 0.5));
  });

  it('refuse tout le groupe si une seule est en conflit (règle 5), rien ne bouge', () => {
    expect(setActionsStep(system(), ['g1', 'sg1'], 3)).toEqual({
      ok: false,
      error: 'STEP_CONFLICT',
    });
  });

  it('refuse un groupe qui se gênerait lui-même, une étape invalide ou une action inconnue', () => {
    expect(setActionsStep(system(), ['g1', 'g3'], 5)).toEqual({
      ok: false,
      error: 'STEP_CONFLICT',
    });
    expect(setActionsStep(system(), ['g1'], 0)).toEqual({ ok: false, error: 'INVALID_STEP' });
    expect(setActionsStep(system(), ['g1', 'zz'], 2)).toEqual({
      ok: false,
      error: 'UNKNOWN_ACTION',
    });
  });

  it('les supprime ensemble puis normalise les étapes (règle 13)', () => {
    const play = unwrap(removeActions(system(), ['g1', 'sg1']));
    expect(steps(play)).toEqual({ f2: 1, g3: 2 });
    expect(removeActions(system(), ['zz'])).toEqual({ ok: false, error: 'UNKNOWN_ACTION' });
  });

  it('la sélection reste dans une seule étape', () => {
    const play = system();
    expect(toggleSelection(play, [], 'g1')).toEqual(['g1']);
    expect(toggleSelection(play, ['g1'], 'sg1')).toEqual(['g1', 'sg1']);
    expect(toggleSelection(play, ['g1', 'sg1'], 'g1')).toEqual(['sg1']);
    // Une action d'une autre étape commence une nouvelle sélection.
    expect(toggleSelection(play, ['g1', 'sg1'], 'f2')).toEqual(['f2']);
  });
});
