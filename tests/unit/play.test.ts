import { describe, expect, it } from 'vitest';
import {
  addPlayer,
  changePosition,
  clearBoard,
  countClampedOnHalf,
  fullToHalf,
  halfToFull,
  linkedActions,
  movePlayer,
  removePlayer,
  setCourtType,
} from '../../src/domain/play';
import { availablePositions, validatePlay } from '../../src/domain/rules';
import { POSITIONS, type Play, type Result } from '../../src/domain/types';
import { emptyPlay, player } from './fixtures';

function unwrap(r: Result<Play>): Play {
  if (!r.ok) throw new Error(`Résultat en erreur : ${r.error}`);
  return r.value;
}

function fullTeams(): Play {
  let play = emptyPlay();
  POSITIONS.forEach((pos, i) => {
    play = unwrap(addPlayer(play, player(`o${i}`, 'offense', pos, { x: 0.1 + i * 0.2, y: 0.4 })));
    play = unwrap(addPlayer(play, player(`d${i}`, 'defense', pos, { x: 0.1 + i * 0.2, y: 0.3 })));
  });
  return play;
}

describe('Règle 1 : 0 à 5 joueurs par équipe, poste unique', () => {
  it('place 5 + 5 joueurs avec tous les postes (critère M1)', () => {
    const play = fullTeams();
    expect(play.players).toHaveLength(10);
    expect(validatePlay(play)).toEqual([]);
    expect(availablePositions(play, 'offense')).toEqual([]);
    expect(availablePositions(play, 'defense')).toEqual([]);
  });

  it('refuse un poste déjà pris dans la même équipe', () => {
    const play = unwrap(addPlayer(emptyPlay(), player('a', 'offense', 'G')));
    expect(addPlayer(play, player('b', 'offense', 'G'))).toEqual({
      ok: false,
      error: 'POSITION_TAKEN',
    });
  });

  it("autorise le même poste dans l'autre équipe", () => {
    const play = unwrap(addPlayer(emptyPlay(), player('a', 'offense', 'G')));
    expect(addPlayer(play, player('b', 'defense', 'G')).ok).toBe(true);
  });

  it('refuse un 6e joueur', () => {
    const play = fullTeams();
    // Poste quelconque : l'équipe est pleine avant même de vérifier le poste.
    expect(addPlayer(play, player('x', 'offense', 'G'))).toEqual({ ok: false, error: 'TEAM_FULL' });
  });

  it("liste les postes libres dans l'ordre 1 à 5", () => {
    let play = unwrap(addPlayer(emptyPlay(), player('a', 'offense', 'SG')));
    play = unwrap(addPlayer(play, player('b', 'offense', 'PF')));
    expect(availablePositions(play, 'offense')).toEqual(['G', 'F', 'C']);
    expect(availablePositions(play, 'defense')).toEqual(POSITIONS);
  });

  it('change de poste vers un poste libre, refuse un poste pris', () => {
    let play = unwrap(addPlayer(emptyPlay(), player('a', 'offense', 'G')));
    play = unwrap(addPlayer(play, player('b', 'offense', 'SG')));
    expect(changePosition(play, 'a', 'SG')).toEqual({ ok: false, error: 'POSITION_TAKEN' });
    const changed = unwrap(changePosition(play, 'a', 'C'));
    expect(changed.players.find((p) => p.id === 'a')?.position).toBe('C');
    expect(changePosition(play, 'zzz', 'C')).toEqual({ ok: false, error: 'UNKNOWN_PLAYER' });
  });

  it('validatePlay détecte un poste en double', () => {
    const play: Play = {
      ...emptyPlay(),
      players: [player('a', 'offense', 'G'), player('b', 'offense', 'G')],
    };
    expect(validatePlay(play).map((v) => v.rule)).toContain(1);
  });
});

describe('Règles 2 et 3 : deux équipes max, un joueur dans une seule équipe', () => {
  it('validatePlay refuse une équipe inconnue', () => {
    const bad = {
      ...player('a', 'offense', 'G'),
      teamId: 'third',
    } as unknown as Play['players'][0];
    const play: Play = { ...emptyPlay(), players: [bad] };
    expect(validatePlay(play).map((v) => v.rule)).toContain(2);
  });

  it('refuse un identifiant déjà utilisé (un joueur ne peut pas être dans deux équipes)', () => {
    const play = unwrap(addPlayer(emptyPlay(), player('a', 'offense', 'G')));
    expect(addPlayer(play, player('a', 'defense', 'G'))).toEqual({
      ok: false,
      error: 'DUPLICATE_ID',
    });
  });
});

describe('Règle 14 : coordonnées normalisées', () => {
  it('refuse un joueur posé hors de [0, 1]', () => {
    expect(addPlayer(emptyPlay(), player('a', 'offense', 'G', { x: 1.2, y: 0.5 }))).toEqual({
      ok: false,
      error: 'INVALID_POINT',
    });
    expect(addPlayer(emptyPlay(), player('a', 'offense', 'G', { x: NaN, y: 0.5 })).ok).toBe(false);
  });

  it('ramène dans le terrain un joueur déplacé hors limites', () => {
    const play = unwrap(addPlayer(emptyPlay(), player('a', 'offense', 'G')));
    const moved = unwrap(movePlayer(play, 'a', { x: -0.3, y: 1.4 }));
    expect(moved.players[0]?.start).toEqual({ x: 0, y: 1 });
  });

  it("ne modifie pas l'ardoise d'origine (fonctions pures)", () => {
    const play = unwrap(addPlayer(emptyPlay(), player('a', 'offense', 'G')));
    const snapshot = structuredClone(play);
    unwrap(movePlayer(play, 'a', { x: 0.1, y: 0.1 }));
    unwrap(removePlayer(play, 'a'));
    expect(play).toEqual(snapshot);
  });
});

describe('Règle 12 : supprimer un joueur supprime ses actions', () => {
  function playWithActions(): Play {
    let play = unwrap(addPlayer(emptyPlay(), player('g', 'offense', 'G')));
    play = unwrap(addPlayer(play, player('sg', 'offense', 'SG')));
    play = unwrap(addPlayer(play, player('c', 'offense', 'C')));
    const path = [
      { x: 0.5, y: 0.5 },
      { x: 0.4, y: 0.3 },
    ];
    return {
      ...play,
      initialBallHolderId: 'g',
      actions: [
        { id: 'm1', type: 'move', step: 1, playerId: 'sg', path },
        { id: 'p1', type: 'pass', step: 2, playerId: 'g', toPlayerId: 'sg' },
        { id: 's1', type: 'screen', step: 3, playerId: 'c', path, targetPlayerId: 'sg' },
        { id: 'd1', type: 'dribble', step: 3, playerId: 'g', path },
      ],
    };
  }

  it('compte les actions liées (acteur et receveur)', () => {
    expect(linkedActions(playWithActions(), 'sg').map((a) => a.id)).toEqual(['m1', 'p1']);
  });

  it("supprime les actions liées et garde l'écran sans sa cible", () => {
    const play = unwrap(removePlayer(playWithActions(), 'sg'));
    expect(play.players.map((p) => p.id)).toEqual(['g', 'c']);
    expect(play.actions.map((a) => a.id)).toEqual(['s1', 'd1']);
    const screen = play.actions.find((a) => a.id === 's1');
    expect(screen && 'targetPlayerId' in screen).toBe(false);
  });

  it("retire le porteur initial s'il est supprimé", () => {
    const play = unwrap(removePlayer(playWithActions(), 'g'));
    expect(play.initialBallHolderId).toBeNull();
    expect(play.actions.map((a) => a.id)).toEqual(['m1', 's1']);
  });

  it('effacer tout vide joueurs, actions et balle', () => {
    const cleared = clearBoard(playWithActions());
    expect(cleared.players).toEqual([]);
    expect(cleared.actions).toEqual([]);
    expect(cleared.initialBallHolderId).toBeNull();
  });
});

describe('Changement de terrain (demi <-> complet)', () => {
  it('le panier du demi-terrain correspond au panier de gauche du terrain complet', () => {
    expect(halfToFull({ x: 0.5, y: 0 })).toEqual({ x: 0, y: 0.5 });
    expect(halfToFull({ x: 0.5, y: 1 })).toEqual({ x: 0.5, y: 0.5 });
  });

  it('aller-retour sans perte pour un point du demi-terrain', () => {
    const p = { x: 0.23, y: 0.71 };
    const back = fullToHalf(halfToFull(p));
    expect(back.clamped).toBe(false);
    expect(back.point.x).toBeCloseTo(p.x);
    expect(back.point.y).toBeCloseTo(p.y);
  });

  it('ramène sur la ligne médiane un joueur de la moitié droite', () => {
    let play = setCourtType(emptyPlay(), 'full');
    play = unwrap(addPlayer(play, player('a', 'offense', 'G', { x: 0.8, y: 0.5 })));
    expect(countClampedOnHalf(play)).toBe(1);
    const half = setCourtType(play, 'half');
    expect(half.court.type).toBe('half');
    expect(half.players[0]?.start.y).toBe(1);
  });

  it('convertit aussi les tracés', () => {
    const play: Play = {
      ...emptyPlay(),
      players: [player('a', 'offense', 'G')],
      actions: [
        {
          id: 'm',
          type: 'move',
          step: 1,
          playerId: 'a',
          path: [
            { x: 0.5, y: 1 },
            { x: 0.5, y: 0 },
          ],
        },
      ],
    };
    const full = setCourtType(play, 'full');
    const move = full.actions[0];
    expect(move?.type === 'move' && move.path).toEqual([
      { x: 0.5, y: 0.5 },
      { x: 0, y: 0.5 },
    ]);
  });
});
