import { describe, expect, it } from 'vitest';
import { pathLength } from '../../src/rendering/geometry';
import { arrow, badgePosition } from '../../src/rendering/markers';
import { processStroke, simplify, smooth } from '../../src/rendering/stroke';

describe('Tracé à main levée', () => {
  it('simplifie un tracé presque droit en deux points', () => {
    const raw = Array.from({ length: 50 }, (_, i) => ({ x: i * 0.1, y: (i % 2) * 0.02 }));
    expect(simplify(raw)).toEqual([raw[0], raw[49]]);
  });

  it("garde les coins d'un tracé en L", () => {
    const raw = [
      ...Array.from({ length: 10 }, (_, i) => ({ x: i * 0.3, y: 0 })),
      ...Array.from({ length: 10 }, (_, i) => ({ x: 2.7, y: (i + 1) * 0.3 })),
    ];
    const s = simplify(raw);
    expect(s).toHaveLength(3);
    expect(s[1]!.x).toBeCloseTo(2.7);
    expect(s[1]!.y).toBe(0);
  });

  it('le lissage passe par les points de contrôle et conserve les extrémités', () => {
    const ctrl = [
      { x: 0, y: 0 },
      { x: 2, y: 1 },
      { x: 4, y: 0 },
    ];
    const out = smooth(ctrl, 6);
    expect(out[0]).toEqual(ctrl[0]);
    expect(out[out.length - 1]!.x).toBeCloseTo(4);
    expect(out[6]!.x).toBeCloseTo(2);
    expect(out[6]!.y).toBeCloseTo(1);
  });

  it("un geste trop court n'est pas un tracé", () => {
    expect(
      processStroke([
        { x: 0, y: 0 },
        { x: 0.2, y: 0.1 },
      ]),
    ).toBeNull();
    expect(processStroke([{ x: 0, y: 0 }])).toBeNull();
  });

  it("un tracé valide garde son point de départ et son point d'arrivée", () => {
    const raw = Array.from({ length: 30 }, (_, i) => ({ x: i * 0.2, y: Math.sin(i / 5) }));
    const out = processStroke(raw)!;
    expect(out[0]).toEqual(raw[0]);
    expect(out[out.length - 1]!.x).toBeCloseTo(raw[29]!.x);
    expect(out[out.length - 1]!.y).toBeCloseTo(raw[29]!.y);
  });
});

describe('Marqueurs', () => {
  it('la flèche pointe dans la direction de la fin du tracé', () => {
    const a = arrow([
      { x: 0, y: 0 },
      { x: 5, y: 0 },
      { x: 5, y: 3 },
    ])!;
    const pts = a.head.split(' ').map((s) => s.split(',').map(Number));
    expect(pts[0]).toEqual([5, 3]);
    // La base de la flèche est au-dessus de la pointe (tracé qui descend).
    expect(pts[1]![1]).toBeCloseTo(2.5);
    expect(pathLength(a.shaft)).toBeLessThan(8);
  });

  it('la pastille est près du début, à côté du trait', () => {
    const b = badgePosition(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      0.55,
    );
    expect(b.x).toBeCloseTo(1.15);
    expect(Math.abs(b.y)).toBeGreaterThan(0.3);
  });
});
