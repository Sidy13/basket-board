import { describe, expect, it } from 'vitest';
import {
  addAction,
  addPlayer,
  movePlayer,
  reanchorPaths,
  removeAction,
  removePlayer,
  setActionStep,
} from '../../src/domain/play';
import { lastPosition, positionAt } from '../../src/domain/positions';
import { validatePlay } from '../../src/domain/rules';
import {
  defaultStep,
  maxStep,
  normalizeSteps,
  resolveStep,
  stepGroups,
} from '../../src/domain/steps';
import type { Action, Play, Point, Result } from '../../src/domain/types';
import { emptyPlay, player } from './fixtures';

function unwrap(r: Result<Play>): Play {
  if (!r.ok) throw new Error(`Résultat en erreur : ${r.error}`);
  return r.value;
}

const P = (x: number, y: number): Point => ({ x, y });

function base(): Play {
  let play = unwrap(addPlayer(emptyPlay(), player('g', 'offense', 'G', P(0.5, 0.8))));
  play = unwrap(addPlayer(play, player('sg', 'offense', 'SG', P(0.1, 0.5))));
  play = unwrap(addPlayer(play, player('f', 'offense', 'F', P(0.9, 0.5))));
  return play;
}

function move(id: string, playerId: string, step: number, ...path: Point[]): Action {
  return { id, type: 'move', playerId, step, path };
}

describe('Règle 4 : une action a toujours une étape >= 1', () => {
  it.each([0, -1, 1.5, NaN])("refuse l'étape %s", (step) => {
    expect(addAction(base(), move('m', 'g', step, P(0.5, 0.8), P(0.5, 0.4)))).toEqual({
      ok: false,
      error: 'INVALID_STEP',
    });
  });

  it('refuse aussi une renumérotation invalide', () => {
    const play = unwrap(addAction(base(), move('m', 'g', 1, P(0.5, 0.8), P(0.5, 0.4))));
    expect(setActionStep(play, 'm', 0)).toEqual({ ok: false, error: 'INVALID_STEP' });
  });

  it("refuse une courbe hors terrain ou d'un seul point", () => {
    expect(addAction(base(), move('m', 'g', 1, P(0.5, 0.8))).ok).toBe(false);
    expect(addAction(base(), move('m', 'g', 1, P(0.5, 0.8), P(1.3, 0.4))).ok).toBe(false);
    expect(addAction(base(), move('m', 'zz', 1, P(0.5, 0.8), P(0.5, 0.4)))).toEqual({
      ok: false,
      error: 'UNKNOWN_PLAYER',
    });
  });
});

describe('Règle 5 : étapes partagées, une seule courbe par joueur et par étape', () => {
  it("critère M2 : deux joueurs partagent l'étape 2, une troisième courbe est à l'étape 3", () => {
    let play = unwrap(addAction(base(), move('a', 'g', 1, P(0.5, 0.8), P(0.5, 0.6))));
    play = unwrap(addAction(play, move('b', 'sg', 2, P(0.1, 0.5), P(0.2, 0.2))));
    play = unwrap(addAction(play, move('c', 'f', 2, P(0.9, 0.5), P(0.8, 0.2))));
    play = unwrap(addAction(play, move('d', 'g', 3, P(0.5, 0.6), P(0.5, 0.3))));
    expect(stepGroups(play).map((g) => [g.step, g.actions.map((a) => a.id)])).toEqual([
      [1, ['a']],
      [2, ['b', 'c']],
      [3, ['d']],
    ]);
    expect(validatePlay(play)).toEqual([]);
  });

  it('refuse une deuxième courbe du même joueur à la même étape', () => {
    const play = unwrap(addAction(base(), move('a', 'g', 1, P(0.5, 0.8), P(0.5, 0.6))));
    expect(addAction(play, move('b', 'g', 1, P(0.5, 0.6), P(0.5, 0.4)))).toEqual({
      ok: false,
      error: 'STEP_CONFLICT',
    });
    const two = unwrap(addAction(play, move('b', 'g', 2, P(0.5, 0.6), P(0.5, 0.4))));
    expect(setActionStep(two, 'b', 1)).toEqual({ ok: false, error: 'STEP_CONFLICT' });
  });

  it("propose l'étape suivante libre en cas de conflit (8.2)", () => {
    let play = unwrap(addAction(base(), move('a', 'g', 1, P(0.5, 0.8), P(0.5, 0.6))));
    play = unwrap(addAction(play, move('b', 'g', 2, P(0.5, 0.6), P(0.5, 0.4))));
    expect(resolveStep(play, 'g', 1)).toBe(3);
    expect(resolveStep(play, 'sg', 1)).toBe(1);
  });

  it('validatePlay détecte un conflit', () => {
    const play: Play = {
      ...base(),
      actions: [
        move('a', 'g', 1, P(0.5, 0.8), P(0.5, 0.6)),
        move('b', 'g', 1, P(0.5, 0.6), P(0.5, 0.4)),
      ],
    };
    expect(validatePlay(play).map((v) => v.rule)).toContain(5);
  });
});

describe("Attribution de l'étape (8.2)", () => {
  it('maxStep + 1 par défaut, étape de la dernière action en mode "même étape"', () => {
    let play = base();
    expect(defaultStep(play, 'next')).toBe(1);
    expect(defaultStep(play, 'same')).toBe(1);
    play = unwrap(addAction(play, move('a', 'g', 1, P(0.5, 0.8), P(0.5, 0.6))));
    play = unwrap(addAction(play, move('b', 'sg', 2, P(0.1, 0.5), P(0.2, 0.2))));
    expect(defaultStep(play, 'next')).toBe(3);
    expect(defaultStep(play, 'same')).toBe(2);
    expect(maxStep(play)).toBe(2);
  });
});

describe("Règle 10 : position d'un joueur à l'étape n", () => {
  it("position initiale, puis fin de la dernière courbe d'étape <= n", () => {
    // Construite à la main : l'étape 2 (sans action de g) doit garder la position de l'étape 1.
    const play: Play = {
      ...base(),
      actions: [
        move('a', 'g', 1, P(0.5, 0.8), P(0.5, 0.6)),
        move('x', 'sg', 2, P(0.1, 0.5), P(0.2, 0.2)),
        move('b', 'g', 3, P(0.5, 0.6), P(0.3, 0.3)),
      ],
    };
    expect(positionAt(play, 'g', 0)).toEqual(P(0.5, 0.8));
    expect(positionAt(play, 'g', 1)).toEqual(P(0.5, 0.6));
    expect(positionAt(play, 'g', 2)).toEqual(P(0.5, 0.6));
    expect(positionAt(play, 'g', 3)).toEqual(P(0.3, 0.3));
    expect(lastPosition(play, 'g')).toEqual(P(0.3, 0.3));
    expect(lastPosition(play, 'sg')).toEqual(P(0.2, 0.2));
    expect(lastPosition(play, 'f')).toEqual(P(0.9, 0.5));
    expect(positionAt(play, 'inconnu', 1)).toBeNull();
  });

  it('chaque courbe démarre à la position du joueur au début de son étape', () => {
    let play = unwrap(addAction(base(), move('a', 'g', 1, P(0.5, 0.8), P(0.5, 0.6))));
    // Courbe dessinée avec un premier point approximatif : il est raccroché.
    play = unwrap(addAction(play, move('b', 'g', 2, P(0.52, 0.63), P(0.3, 0.3))));
    const b = play.actions.find((a) => a.id === 'b');
    expect(b && 'path' in b && b.path[0]).toEqual(P(0.5, 0.6));
  });

  it('déplacer le joueur raccroche sa première courbe', () => {
    let play = unwrap(addAction(base(), move('a', 'g', 1, P(0.5, 0.8), P(0.5, 0.6))));
    play = unwrap(movePlayer(play, 'g', P(0.4, 0.9)));
    const a = play.actions[0];
    expect(a && 'path' in a && a.path).toEqual([P(0.4, 0.9), P(0.5, 0.6)]);
  });

  it("reanchorPaths ne recrée pas l'ardoise si tout est déjà raccroché", () => {
    const play = unwrap(addAction(base(), move('a', 'g', 1, P(0.5, 0.8), P(0.5, 0.6))));
    expect(reanchorPaths(play)).toBe(play);
  });
});

describe('Règle 13 : normalisation des étapes', () => {
  it("renumérote 1, 2, 3 en gardant l'ordre relatif et les étapes partagées", () => {
    const play: Play = {
      ...base(),
      actions: [
        move('a', 'g', 2, P(0.5, 0.8), P(0.5, 0.6)),
        move('b', 'sg', 5, P(0.1, 0.5), P(0.2, 0.2)),
        move('c', 'f', 5, P(0.9, 0.5), P(0.8, 0.2)),
        move('d', 'g', 9, P(0.5, 0.6), P(0.5, 0.3)),
      ],
    };
    expect(normalizeSteps(play).actions.map((a) => a.step)).toEqual([1, 2, 2, 3]);
  });

  it("supprimer la seule action d'une étape ne laisse pas de trou", () => {
    let play = unwrap(addAction(base(), move('a', 'g', 1, P(0.5, 0.8), P(0.5, 0.6))));
    play = unwrap(addAction(play, move('b', 'sg', 2, P(0.1, 0.5), P(0.2, 0.2))));
    play = unwrap(addAction(play, move('c', 'f', 3, P(0.9, 0.5), P(0.8, 0.2))));
    play = unwrap(removeAction(play, 'b'));
    expect(play.actions.map((a) => [a.id, a.step])).toEqual([
      ['a', 1],
      ['c', 2],
    ]);
    expect(removeAction(play, 'zz')).toEqual({ ok: false, error: 'UNKNOWN_ACTION' });
  });

  it('déplacer une action vers une autre étape normalise et raccroche', () => {
    let play = unwrap(addAction(base(), move('a', 'g', 1, P(0.5, 0.8), P(0.5, 0.6))));
    play = unwrap(addAction(play, move('b', 'sg', 2, P(0.1, 0.5), P(0.2, 0.2))));
    play = unwrap(addAction(play, move('c', 'g', 3, P(0.5, 0.6), P(0.5, 0.3))));
    play = unwrap(setActionStep(play, 'b', 1));
    expect(play.actions.map((a) => [a.id, a.step])).toEqual([
      ['a', 1],
      ['b', 1],
      ['c', 2],
    ]);
  });

  it('supprimer un joueur normalise les étapes restantes', () => {
    let play = unwrap(addAction(base(), move('a', 'g', 1, P(0.5, 0.8), P(0.5, 0.6))));
    play = unwrap(addAction(play, move('b', 'sg', 2, P(0.1, 0.5), P(0.2, 0.2))));
    play = unwrap(removePlayer(play, 'g'));
    expect(play.actions.map((a) => [a.id, a.step])).toEqual([['b', 1]]);
  });
});
