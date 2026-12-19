import { describe, expect, it } from 'vitest';
import {
  addAction,
  addPlayer,
  moveAction,
  setBallHolder,
  setStepNote,
} from '../../src/domain/play';
import { possessionIssues } from '../../src/domain/possession';
import type { Action, Play, Point, Result } from '../../src/domain/types';
import { emptyPlay, player } from './fixtures';

const unwrap = (r: Result<Play>): Play => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const P = (x: number, y: number): Point => ({ x, y });
const move = (id: string, playerId: string, step: number, x: number): Action => ({
  id,
  type: 'move',
  playerId,
  step,
  path: [P(x, 0.7), P(x, 0.4)],
});

/** Étape 1 : a, b, c (trois joueurs) ; étape 2 : d (joueur 1, qui a déjà a à l'étape 1). */
function base(): Play {
  let play = emptyPlay();
  for (const [id, pos, x] of [
    ['p1', 'G', 0.2],
    ['p2', 'SG', 0.4],
    ['p3', 'F', 0.6],
  ] as const) {
    play = unwrap(addPlayer(play, player(id, 'offense', pos, P(x, 0.7))));
  }
  play = unwrap(addAction(play, move('a', 'p1', 1, 0.2)));
  play = unwrap(addAction(play, move('b', 'p2', 1, 0.4)));
  play = unwrap(addAction(play, move('c', 'p3', 1, 0.6)));
  return unwrap(addAction(play, move('d', 'p2', 2, 0.4)));
}
const order = (p: Play, step: number) => p.actions.filter((a) => a.step === step).map((a) => a.id);

describe('Règle 47 : glisser-déposer d’une action', () => {
  it('change l’ordre dans la même étape', () => {
    const p = base();
    expect(order(unwrap(moveAction(p, 'c', 1, 0)), 1)).toEqual(['c', 'a', 'b']);
    expect(order(unwrap(moveAction(p, 'a', 1, 1)), 1)).toEqual(['b', 'a', 'c']);
    expect(order(unwrap(moveAction(p, 'a', 1, 99)), 1)).toEqual(['b', 'c', 'a']);
  });

  it('ne change rien (même objet) si la place est la même', () => {
    const p = base();
    expect(unwrap(moveAction(p, 'b', 1, 1))).toBe(p);
  });

  it('fait passer une action d’une étape à une autre, à la position voulue', () => {
    const p = unwrap(moveAction(base(), 'c', 2, 0));
    expect(order(p, 1)).toEqual(['a', 'b']);
    expect(order(p, 2)).toEqual(['c', 'd']);
  });

  it('refuse un conflit : le joueur a déjà une courbe à l’étape visée', () => {
    expect(moveAction(base(), 'b', 2, 0)).toEqual({ ok: false, error: 'STEP_CONFLICT' });
  });

  it('refuse une passe dans une étape qui a déjà une passe ou un tir', () => {
    let p = unwrap(setBallHolder(base(), 'p1'));
    p = unwrap(addAction(p, { id: 'pa', type: 'pass', playerId: 'p1', toPlayerId: 'p2', step: 1 }));
    p = unwrap(addAction(p, { id: 'pb', type: 'pass', playerId: 'p2', toPlayerId: 'p1', step: 2 }));
    expect(moveAction(p, 'pb', 1, 0)).toEqual({ ok: false, error: 'PASS_CONFLICT' });
  });

  it('refuse un déplacement qui casserait la possession', () => {
    let p = unwrap(setBallHolder(base(), 'p1'));
    p = unwrap(addAction(p, { id: 'pa', type: 'pass', playerId: 'p1', toPlayerId: 'p2', step: 1 }));
    p = unwrap(addAction(p, { id: 'pb', type: 'pass', playerId: 'p2', toPlayerId: 'p3', step: 2 }));
    // La passe de p2 avant celle de p1 : p2 n'a pas encore la balle.
    expect(moveAction(p, 'pb', 1, 0).ok).toBe(false);
    expect(possessionIssues(p)).toEqual([]);
  });

  it('une étape vidée disparaît : les suivantes se renumérotent, la note de la vidée aussi', () => {
    let p = unwrap(setStepNote(base(), 2, 'deux'));
    p = unwrap(moveAction(p, 'd', 3, 0)); // d vers une étape nouvelle (3) : 2 se vide
    expect(order(p, 2)).toEqual(['d']);
    expect(p.stepNotes).toBeUndefined();
  });

  it('refuse une action ou une étape invalide', () => {
    expect(moveAction(base(), 'zzz', 1, 0)).toEqual({ ok: false, error: 'UNKNOWN_ACTION' });
    expect(moveAction(base(), 'a', 0, 0)).toEqual({ ok: false, error: 'INVALID_STEP' });
  });
});
