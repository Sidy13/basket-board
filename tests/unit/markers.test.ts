import { describe, expect, it } from 'vitest';
import { addPlayer, setBallHolder } from '../../src/domain/play';
import type { Play, Result } from '../../src/domain/types';
import { dist } from '../../src/rendering/geometry';
import { DRIBBLE_AMPLITUDE, screenBar, trimSegment, wavy } from '../../src/rendering/markers';
import { nearestPlayer } from '../../src/rendering/picking';
import { emptyPlay, player } from './fixtures';

const unwrap = (r: Result<Play>) => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

describe('Dribble : trait ondulé calculé au rendu', () => {
  const straight = [
    { x: 0, y: 0 },
    { x: 5, y: 0 },
  ];

  it("oscille autour de la courbe sans dépasser l'amplitude", () => {
    const w = wavy(straight);
    const ys = w.map((p) => p.y);
    expect(Math.max(...ys)).toBeGreaterThan(DRIBBLE_AMPLITUDE * 0.9);
    expect(Math.min(...ys)).toBeLessThan(-DRIBBLE_AMPLITUDE * 0.9);
    expect(Math.max(...ys.map(Math.abs))).toBeLessThanOrEqual(DRIBBLE_AMPLITUDE + 1e-9);
  });

  it('part du début et finit exactement au bout de la courbe, en ligne droite', () => {
    const w = wavy(straight);
    expect(w[0]).toEqual({ x: 0, y: 0 });
    expect(w[w.length - 1]).toEqual({ x: 5, y: 0 });
    expect(w[w.length - 2]!.y).toBeCloseTo(0);
  });

  it('laisse une courbe trop courte intacte', () => {
    const short = [
      { x: 0, y: 0 },
      { x: 0.5, y: 0 },
    ];
    expect(wavy(short)).toEqual(short);
  });
});

describe('Écran : barre perpendiculaire à la tangente finale', () => {
  it('centre la barre sur l’extrémité, perpendiculaire au trajet', () => {
    const bar = screenBar([
      { x: 0, y: 0 },
      { x: 0, y: 3 },
    ])!;
    expect(bar[0].y).toBeCloseTo(3);
    expect(bar[1].y).toBeCloseTo(3);
    expect((bar[0].x + bar[1].x) / 2).toBeCloseTo(0);
    expect(dist(bar[0], bar[1])).toBeCloseTo(0.9);
  });
});

describe('Passe : segment raccourci aux jetons', () => {
  it('retire le rayon des jetons aux deux bouts', () => {
    const [a, b] = trimSegment({ x: 0, y: 0 }, { x: 10, y: 0 }, 1, 2);
    expect(a).toEqual({ x: 1, y: 0 });
    expect(b).toEqual({ x: 8, y: 0 });
  });
});

describe("Cible d'un écran : joueur le plus proche", () => {
  let play = emptyPlay();
  play = unwrap(addPlayer(play, player('c', 'offense', 'C', { x: 0.5, y: 0.3 })));
  play = unwrap(addPlayer(play, player('dg', 'defense', 'G', { x: 0.2, y: 0.5 })));
  play = unwrap(setBallHolder(play, 'c'));

  it("trouve le joueur proche de l'extrémité, jamais le poseur", () => {
    expect(nearestPlayer(play, { x: 0.22, y: 0.48 }, 1, 'half', 'c')).toBe('dg');
    expect(nearestPlayer(play, { x: 0.5, y: 0.31 }, 1, 'half', 'c')).toBeNull();
  });

  it('ne cible personne au-delà du rayon', () => {
    expect(nearestPlayer(play, { x: 0.8, y: 0.9 }, 1, 'half', 'c')).toBeNull();
  });
});
