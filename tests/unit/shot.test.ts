import { describe, expect, it } from 'vitest';
import { basketPoint } from '../../src/domain/court';
import { addAction, addPlayer, setBallHolder, setCourtType } from '../../src/domain/play';
import { finalHolder, holderAt, possessionIssues } from '../../src/domain/possession';
import { shotEndpoints } from '../../src/domain/positions';
import { fromJSON, toJSON } from '../../src/domain/serialization';
import { buildTimeline, sample } from '../../src/domain/timeline';
import type { Action, Play, Point, Result } from '../../src/domain/types';
import { emptyPlay, player } from './fixtures';

const unwrap = (r: Result<Play>): Play => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const P = (x: number, y: number): Point => ({ x, y });
const shot = (id: string, playerId: string, step: number): Action => ({
  id,
  type: 'shot',
  playerId,
  step,
});

/** G a la balle, SG et un défenseur D. */
function base(court: 'half' | 'full' = 'half'): Play {
  let play = emptyPlay(court);
  play = unwrap(addPlayer(play, player('g', 'offense', 'G', P(0.5, 0.6))));
  play = unwrap(addPlayer(play, player('sg', 'offense', 'SG', P(0.2, 0.5))));
  play = unwrap(addPlayer(play, player('d', 'defense', 'G', P(0.5, 0.5))));
  return unwrap(setBallHolder(play, 'g'));
}

describe('Règle 45 : le tir', () => {
  it('le porteur peut tirer, la balle part ensuite : plus de porteur', () => {
    const play = unwrap(addAction(base(), shot('s', 'g', 1)));
    expect(possessionIssues(play)).toEqual([]);
    expect(holderAt(play, 0)).toBe('g');
    expect(holderAt(play, 1)).toBeNull();
    expect(finalHolder(play)).toBeNull();
  });

  it('un joueur sans la balle ne peut pas tirer', () => {
    expect(addAction(base(), shot('s', 'sg', 1))).toEqual({ ok: false, error: 'NOT_BALL_HOLDER' });
    expect(addAction(base(), shot('s', 'd', 1))).toEqual({ ok: false, error: 'NOT_BALL_HOLDER' });
    const nobody = unwrap(setBallHolder(base(), null));
    expect(addAction(nobody, shot('s', 'g', 1))).toEqual({ ok: false, error: 'NO_BALL' });
  });

  it('après un tir plus personne ne peut passer ni dribbler', () => {
    const play = unwrap(addAction(base(), shot('s', 'g', 1)));
    const pass: Action = { id: 'p', type: 'pass', playerId: 'g', toPlayerId: 'sg', step: 2 };
    expect(addAction(play, pass)).toEqual({ ok: false, error: 'NO_BALL' });
    const move: Action = {
      id: 'm',
      type: 'move',
      playerId: 'g',
      step: 2,
      path: [P(0.5, 0.6), P(0.5, 0.3)],
    };
    // Un déplacement reste possible, mais ce n'est plus un dribble.
    expect(unwrap(addAction(play, move)).actions.find((a) => a.id === 'm')?.type).toBe('move');
  });

  it('une seule passe ou un seul tir par étape (règle 17)', () => {
    const pass: Action = { id: 'p', type: 'pass', playerId: 'g', toPlayerId: 'sg', step: 1 };
    const withShot = unwrap(addAction(base(), shot('s', 'g', 1)));
    expect(addAction(withShot, pass)).toEqual({ ok: false, error: 'PASS_CONFLICT' });
    const withPass = unwrap(addAction(base(), pass));
    expect(addAction(withPass, shot('s', 'sg', 1))).toEqual({ ok: false, error: 'PASS_CONFLICT' });
    // Une passe à l'étape 1, un tir à l'étape 2 par le receveur : valide.
    expect(possessionIssues(unwrap(addAction(withPass, shot('s', 'sg', 2))))).toEqual([]);
  });

  it('le tireur peut dribbler puis tirer à la même étape, le tir part de son arrivée', () => {
    let play = base();
    play = unwrap(
      addAction(play, {
        id: 'm',
        type: 'move',
        playerId: 'g',
        step: 1,
        path: [P(0.5, 0.6), P(0.5, 0.3)],
      }),
    );
    play = unwrap(addAction(play, shot('s', 'g', 1)));
    expect(play.actions.find((a) => a.id === 'm')?.type).toBe('dribble');
    const s = play.actions.find((a) => a.id === 's');
    if (s?.type !== 'shot') throw new Error('tir attendu');
    expect(shotEndpoints(play, s)?.from).toEqual(P(0.5, 0.3));
  });

  it('vise le panier du demi-terrain, ou le plus proche sur le terrain complet', () => {
    expect(basketPoint('half', P(0.1, 0.9))).toEqual(P(0.5, 1.575 / 14));
    expect(basketPoint('full', P(0.2, 0.7)).x).toBeCloseTo(1.575 / 28);
    expect(basketPoint('full', P(0.8, 0.2)).x).toBeCloseTo(1 - 1.575 / 28);
    expect(basketPoint('full', P(0.8, 0.2)).y).toBe(0.5);
  });

  it('survit au changement de terrain et à l’export JSON', () => {
    const play = unwrap(addAction(base(), shot('s', 'g', 1)));
    expect(setCourtType(play, 'full').actions.find((a) => a.id === 's')).toEqual(shot('s', 'g', 1));
    expect(fromJSON(toJSON(play))).toEqual({ ok: true, value: play });
    expect(toJSON(play)).toContain('{"id":"s","type":"shot","playerId":"g","step":1}');
  });
});

describe('Lecture d’un tir (règles 17, 21 et 45)', () => {
  it('la balle vole du tireur au panier après les déplacements, puis y reste', () => {
    let play = base();
    play = unwrap(
      addAction(play, {
        id: 'm',
        type: 'move',
        playerId: 'g',
        step: 1,
        path: [P(0.5, 0.6), P(0.5, 0.4)],
      }),
    );
    play = unwrap(addAction(play, shot('s', 'g', 1)));
    const tl = buildTimeline(play);
    const bounds = tl.stepBounds[0]!;
    expect(tl.issue).toBeNull();
    expect(tl.duration).toBeCloseTo(bounds.phaseAEnd + 0.7);
    expect(tl.ball.map((b) => b.kind)).toEqual(['carried', 'shot', 'loose']);

    const basket = basketPoint('half', P(0.5, 0.4));
    // Avant le tir : dans les mains du tireur, qui dribble.
    const before = sample(tl, play, bounds.phaseAEnd - 0.01);
    expect(before.holderId).toBe('g');
    // En vol : plus de porteur, la balle est entre le tireur et le panier.
    const flying = sample(tl, play, bounds.phaseAEnd + 0.35);
    expect(flying.holderId).toBeNull();
    expect(flying.ball!.y).toBeGreaterThan(basket.y);
    expect(flying.ball!.y).toBeLessThan(0.4);
    // Après : au panier.
    const end = sample(tl, play, tl.duration);
    expect(end.ball).toEqual(basket);
    expect(end.holderId).toBeNull();
  });

  it('la balle reste au panier pendant les étapes suivantes', () => {
    let play = unwrap(addAction(base(), shot('s', 'g', 1)));
    play = unwrap(
      addAction(play, {
        id: 'm',
        type: 'move',
        playerId: 'sg',
        step: 2,
        path: [P(0.2, 0.5), P(0.3, 0.3)],
      }),
    );
    const tl = buildTimeline(play);
    expect(tl.stepBounds).toHaveLength(2);
    expect(sample(tl, play, tl.duration).ball).toEqual(basketPoint('half', P(0.5, 0.6)));
  });
});

describe('Balle au panier (règles 21 et 45)', () => {
  it('le décalage « à la main » s’efface pendant le tir : la balle finit centrée sur l’arceau', () => {
    const play = unwrap(addAction(base(), shot('s', 'g', 1)));
    const tl = buildTimeline(play);
    const { phaseAEnd } = tl.stepBounds[0]!;
    expect(sample(tl, play, phaseAEnd - 0.01).ballOffset).toBe(1);
    const half = sample(tl, play, phaseAEnd + 0.35).ballOffset;
    expect(half).toBeGreaterThan(0.3);
    expect(half).toBeLessThan(0.7);
    expect(sample(tl, play, tl.duration).ballOffset).toBe(0);
  });

  it('une passe garde le décalage pendant tout son vol', () => {
    const pass: Action = { id: 'p', type: 'pass', playerId: 'g', toPlayerId: 'sg', step: 1 };
    const play = unwrap(addAction(base(), pass));
    const tl = buildTimeline(play);
    const mid = tl.stepBounds[0]!.phaseAEnd + 0.25;
    expect(sample(tl, play, mid).ballOffset).toBe(1);
  });
});
