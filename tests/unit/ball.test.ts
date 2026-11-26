import { describe, expect, it } from 'vitest';
import {
  addAction,
  addPlayer,
  removeAction,
  removePlayer,
  setActionStep,
  setBallHolder,
  setScreenTarget,
} from '../../src/domain/play';
import { lastPosition, passEndpoints, positionAt } from '../../src/domain/positions';
import {
  finalHolder,
  holderAt,
  holderAtStart,
  possessionIssues,
} from '../../src/domain/possession';
import { validatePlay } from '../../src/domain/rules';
import { resolveStep } from '../../src/domain/steps';
import type { Action, PassAction, Play, Point, Result, ScreenAction } from '../../src/domain/types';
import { emptyPlay, player } from './fixtures';

function unwrap(r: Result<Play>): Play {
  if (!r.ok) throw new Error(`Résultat en erreur : ${r.error}`);
  return r.value;
}

const P = (x: number, y: number): Point => ({ x, y });

/** G a la balle. SG et C en attaque, un défenseur G. */
function base(): Play {
  let play = emptyPlay();
  play = unwrap(addPlayer(play, player('g', 'offense', 'G', P(0.5, 0.8))));
  play = unwrap(addPlayer(play, player('sg', 'offense', 'SG', P(0.1, 0.5))));
  play = unwrap(addPlayer(play, player('c', 'offense', 'C', P(0.5, 0.3))));
  play = unwrap(addPlayer(play, player('dg', 'defense', 'G', P(0.15, 0.45))));
  return unwrap(setBallHolder(play, 'g'));
}

const pass = (id: string, from: string, to: string, step: number): PassAction => ({
  id,
  type: 'pass',
  playerId: from,
  toPlayerId: to,
  step,
});
const dribble = (id: string, playerId: string, step: number, ...path: Point[]): Action => ({
  id,
  type: 'dribble',
  playerId,
  step,
  path,
});
const move = (id: string, playerId: string, step: number, ...path: Point[]): Action => ({
  id,
  type: 'move',
  playerId,
  step,
  path,
});
const screen = (id: string, playerId: string, step: number, ...path: Point[]): ScreenAction => ({
  id,
  type: 'screen',
  playerId,
  step,
  path,
});

const add = (play: Play, ...actions: Action[]) =>
  actions.reduce((p, a) => unwrap(addAction(p, a)), play);

describe('Règle 6 : un seul porteur, choisi parmi les attaquants', () => {
  it('le porteur initial est un attaquant', () => {
    const play = base();
    expect(play.initialBallHolderId).toBe('g');
    expect(holderAt(play, 0)).toBe('g');
    expect(setBallHolder(play, 'dg')).toEqual({ ok: false, error: 'NOT_OFFENSE' });
    expect(setBallHolder(play, 'zz')).toEqual({ ok: false, error: 'UNKNOWN_PLAYER' });
  });

  it('donner la balle à un autre attaquant la retire au précédent', () => {
    const play = unwrap(setBallHolder(base(), 'sg'));
    expect(play.initialBallHolderId).toBe('sg');
    expect(unwrap(setBallHolder(play, null)).initialBallHolderId).toBeNull();
  });

  it('validatePlay signale un porteur initial défenseur', () => {
    const play = { ...base(), initialBallHolderId: 'dg' };
    expect(validatePlay(play).some((v) => v.rule === 6)).toBe(true);
    expect(validatePlay(base())).toEqual([]);
  });

  it('supprimer le porteur initial laisse la balle à personne (règle 12)', () => {
    const play = unwrap(removePlayer(base(), 'g'));
    expect(play.initialBallHolderId).toBeNull();
  });
});

const typeOf = (play: Play, id: string) => play.actions.find((a) => a.id === id)?.type;

describe('Règle 7 (décision 19) : un déplacement du porteur est un dribble', () => {
  it('le porteur dribble, sa position suit la courbe', () => {
    const play = add(base(), move('m', 'g', 1, P(0.5, 0.8), P(0.7, 0.6)));
    expect(typeOf(play, 'm')).toBe('dribble');
    expect(lastPosition(play, 'g')).toEqual(P(0.7, 0.6));
  });

  it('un dribble demandé pour un non-porteur est enregistré comme déplacement', () => {
    const play = add(base(), dribble('d', 'sg', 1, P(0.1, 0.5), P(0.3, 0.5)));
    expect(typeOf(play, 'd')).toBe('move');
    expect(possessionIssues(play)).toEqual([]);
  });

  it('sans porteur, personne ne dribble', () => {
    const play = add(
      unwrap(setBallHolder(base(), null)),
      move('m', 'g', 1, P(0.5, 0.8), P(0.7, 0.6)),
    );
    expect(typeOf(play, 'm')).toBe('move');
  });

  it("après une passe, le receveur dribble à l'étape suivante, plus l'émetteur", () => {
    const play = add(
      base(),
      pass('p', 'g', 'sg', 1),
      move('m1', 'sg', 2, P(0.1, 0.5), P(0.3, 0.3)),
      move('m2', 'g', 3, P(0.5, 0.8), P(0.7, 0.6)),
    );
    expect(typeOf(play, 'm1')).toBe('dribble');
    expect(typeOf(play, 'm2')).toBe('move');
  });

  it('le type est recalculé quand la possession change', () => {
    const play = add(base(), pass('p', 'g', 'sg', 1), move('m', 'sg', 2, P(0.1, 0.5), P(0.3, 0.3)));
    // Sans la passe, SG n'a plus la balle : son dribble redevient un déplacement, sans incohérence.
    const without = unwrap(removeAction(play, 'p'));
    expect(typeOf(without, 'm')).toBe('move');
    expect(possessionIssues(without)).toEqual([]);
    // Donner la balle à SG au départ en refait un dribble.
    expect(typeOf(unwrap(setBallHolder(without, 'sg')), 'm')).toBe('dribble');
    // Renuméroter le déplacement avant la passe : SG n'a pas encore la balle.
    expect(typeOf(unwrap(setActionStep(play, 'm', 1)), 'm')).toBe('move');
  });

  it('possessionIssues signale quand même un dribble incohérent écrit à la main', () => {
    const play = { ...base(), actions: [dribble('d', 'sg', 1, P(0.1, 0.5), P(0.3, 0.3))] };
    expect(possessionIssues(play)).toEqual([{ actionId: 'd', step: 1, error: 'NOT_BALL_HOLDER' }]);
  });
});

describe('Règle 8 : passe émise par le porteur vers un coéquipier', () => {
  it('le receveur devient porteur après la passe', () => {
    const play = add(base(), pass('p1', 'g', 'sg', 1), pass('p2', 'sg', 'c', 2));
    expect(holderAt(play, 0)).toBe('g');
    expect(holderAt(play, 1)).toBe('sg');
    expect(holderAtStart(play, 2)).toBe('sg');
    expect(finalHolder(play)).toBe('c');
    expect(possessionIssues(play)).toEqual([]);
  });

  it('refuse une passe émise par un non-porteur', () => {
    expect(addAction(base(), pass('p', 'sg', 'c', 1))).toEqual({
      ok: false,
      error: 'NOT_BALL_HOLDER',
    });
  });

  it('refuse une passe sans porteur', () => {
    const play = unwrap(setBallHolder(base(), null));
    expect(addAction(play, pass('p', 'g', 'sg', 1))).toEqual({ ok: false, error: 'NO_BALL' });
  });

  it.each([
    ['à soi-même', 'g'],
    ['à un adversaire', 'dg'],
    ['à un joueur inconnu', 'zz'],
  ])('refuse une passe %s', (_, to) => {
    expect(addAction(base(), pass('p', 'g', to, 1))).toEqual({
      ok: false,
      error: 'INVALID_RECEIVER',
    });
  });

  it('supprimer le receveur supprime la passe (règle 12)', () => {
    const play = unwrap(removePlayer(add(base(), pass('p', 'g', 'sg', 1)), 'sg'));
    expect(play.actions).toEqual([]);
  });
});

describe('Règle 9 : déplacements puis passe dans une même étape', () => {
  it("le porteur peut dribbler puis passer à la même étape, le receveur peut s'y déplacer", () => {
    const play = add(
      base(),
      dribble('d', 'g', 1, P(0.5, 0.8), P(0.6, 0.6)),
      move('m', 'sg', 1, P(0.1, 0.5), P(0.2, 0.2)),
      pass('p', 'g', 'sg', 1),
    );
    expect(possessionIssues(play)).toEqual([]);
    expect(finalHolder(play)).toBe('sg');
  });

  it("la passe relie les positions d'arrivée des deux joueurs", () => {
    const play = add(
      base(),
      dribble('d', 'g', 1, P(0.5, 0.8), P(0.6, 0.6)),
      move('m', 'sg', 1, P(0.1, 0.5), P(0.2, 0.2)),
      pass('p', 'g', 'sg', 1),
    );
    const p = play.actions.find((a): a is PassAction => a.type === 'pass')!;
    expect(passEndpoints(play, p)).toEqual({ from: P(0.6, 0.6), to: P(0.2, 0.2) });
  });

  it("le receveur qui bouge pendant l'étape où il reçoit ne dribble pas (la passe vient après)", () => {
    const play = add(base(), pass('p', 'g', 'sg', 1), move('m', 'sg', 1, P(0.1, 0.5), P(0.3, 0.3)));
    expect(typeOf(play, 'm')).toBe('move');
  });
});

describe('Règle 17 : au plus une passe par étape', () => {
  it('refuse une deuxième passe à la même étape', () => {
    const play = add(base(), pass('p1', 'g', 'sg', 1));
    expect(addAction(play, pass('p2', 'g', 'c', 1))).toEqual({
      ok: false,
      error: 'PASS_CONFLICT',
    });
  });

  it("propose l'étape suivante pour une passe en conflit", () => {
    const play = add(base(), pass('p1', 'g', 'sg', 1));
    expect(resolveStep(play, 'sg', 1, 'pass')).toBe(2);
    expect(resolveStep(play, 'sg', 1, 'move')).toBe(1);
  });

  it('refuse de renuméroter une passe sur une étape qui en a déjà une', () => {
    const play = add(base(), pass('p1', 'g', 'sg', 1), pass('p2', 'sg', 'c', 2));
    expect(setActionStep(play, 'p2', 1)).toEqual({ ok: false, error: 'PASS_CONFLICT' });
  });
});

describe('Règle 10 et décision 17 : un écran déplace le poseur', () => {
  it("le poseur reste à l'emplacement de son écran", () => {
    const play = add(base(), screen('s', 'c', 1, P(0.5, 0.3), P(0.2, 0.42)));
    expect(positionAt(play, 'c', 0)).toEqual(P(0.5, 0.3));
    expect(positionAt(play, 'c', 1)).toEqual(P(0.2, 0.42));
  });

  it("la courbe suivante du poseur part de l'écran", () => {
    let play = add(base(), screen('s', 'c', 1, P(0.5, 0.3), P(0.2, 0.42)));
    play = add(play, move('m', 'c', 2, P(0.9, 0.9), P(0.5, 0.1)));
    const m = play.actions.find((a) => a.id === 'm');
    expect(m && 'path' in m && m.path[0]).toEqual(P(0.2, 0.42));
  });

  it('décision 6 : pas de déplacement et d’écran du même joueur à la même étape', () => {
    const play = add(base(), screen('s', 'c', 1, P(0.5, 0.3), P(0.2, 0.42)));
    expect(addAction(play, move('m', 'c', 1, P(0.5, 0.3), P(0.5, 0.1)))).toEqual({
      ok: false,
      error: 'STEP_CONFLICT',
    });
  });
});

describe('Règle 11 : écran avec cible optionnelle', () => {
  it('un écran sans cible est valide', () => {
    const play = add(base(), screen('s', 'c', 1, P(0.5, 0.3), P(0.2, 0.42)));
    expect(play.actions[0]).not.toHaveProperty('targetPlayerId');
  });

  it('la cible peut être posée, changée ou retirée', () => {
    let play = add(base(), screen('s', 'c', 1, P(0.5, 0.3), P(0.2, 0.42)));
    play = unwrap(setScreenTarget(play, 's', 'dg'));
    expect(play.actions[0]).toMatchObject({ targetPlayerId: 'dg' });
    play = unwrap(setScreenTarget(play, 's', 'sg'));
    expect(play.actions[0]).toMatchObject({ targetPlayerId: 'sg' });
    play = unwrap(setScreenTarget(play, 's', null));
    expect(play.actions[0]).not.toHaveProperty('targetPlayerId');
  });

  it('refuse une cible qui est le poseur ou un joueur inconnu', () => {
    const play = add(base(), screen('s', 'c', 1, P(0.5, 0.3), P(0.2, 0.42)));
    expect(setScreenTarget(play, 's', 'c')).toEqual({ ok: false, error: 'INVALID_TARGET' });
    expect(setScreenTarget(play, 's', 'zz')).toEqual({ ok: false, error: 'INVALID_TARGET' });
    expect(
      addAction(base(), { ...screen('s2', 'c', 1, P(0.5, 0.3), P(0.2, 0.4)), targetPlayerId: 'c' }),
    ).toEqual({ ok: false, error: 'INVALID_TARGET' });
  });
});

describe('Règle 24 : une incohérence est signalée, jamais silencieuse', () => {
  /** G passe à SG (étape 1), C bouge (2), SG passe à C (3). */
  const chain = () =>
    add(
      base(),
      pass('p1', 'g', 'sg', 1),
      move('m', 'c', 2, P(0.5, 0.3), P(0.5, 0.1)),
      pass('p2', 'sg', 'c', 3),
    );

  it('supprimer une passe signale la passe suivante qui en dépendait', () => {
    const broken = unwrap(removeAction(chain(), 'p1'));
    expect(possessionIssues(broken)).toEqual([
      { actionId: 'p2', step: 2, error: 'NOT_BALL_HOLDER' },
    ]);
    expect(validatePlay(broken).some((v) => v.rule === 8)).toBe(true);
  });

  it('changer de porteur initial signale les passes devenues fausses', () => {
    const play = unwrap(setBallHolder(add(base(), pass('p', 'g', 'sg', 1)), 'c'));
    expect(possessionIssues(play)).toEqual([{ actionId: 'p', step: 1, error: 'NOT_BALL_HOLDER' }]);
  });

  it('refuse une renumérotation qui casserait la possession', () => {
    const play = add(
      base(),
      move('m', 'c', 1, P(0.5, 0.3), P(0.5, 0.1)),
      pass('p1', 'g', 'sg', 2),
      pass('p2', 'sg', 'c', 3),
    );
    // La passe de SG avant celle de G : SG n'a pas encore la balle.
    expect(setActionStep(play, 'p2', 1)).toEqual({ ok: false, error: 'NOT_BALL_HOLDER' });
  });

  it("n'empêche pas d'ajouter une action sans lien sur une ardoise déjà incohérente", () => {
    const broken = unwrap(removeAction(chain(), 'p1'));
    expect(addAction(broken, move('m2', 'dg', 3, P(0.15, 0.45), P(0.3, 0.3))).ok).toBe(true);
  });
});
