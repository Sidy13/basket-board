import { describe, expect, it } from 'vitest';
import { addAction, addPlayer, setCourtType, setScreenBarAngle } from '../../src/domain/play';
import { contentKey, fromJSON, fromObject, toJSON } from '../../src/domain/serialization';
import { normalizeBarAngle } from '../../src/domain/screenAngle';
import type { Play, Point, Result, ScreenAction } from '../../src/domain/types';
import { actionShape } from '../../src/rendering/actionShapes';
import { barAngleToward } from '../../src/rendering/markers';
import { emptyPlay, player } from './fixtures';

const unwrap = (r: Result<Play>): Play => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const P = (x: number, y: number): Point => ({ x, y });

/** Le pivot monte tout droit (vers le panier) et pose un écran. */
function system(): Play {
  let play = emptyPlay();
  play = unwrap(addPlayer(play, player('c', 'offense', 'C', P(0.5, 0.6))));
  play = unwrap(addPlayer(play, player('g', 'offense', 'G', P(0.2, 0.8))));
  play = unwrap(
    addAction(play, {
      id: 's',
      type: 'screen',
      playerId: 'c',
      step: 1,
      path: [P(0.5, 0.6), P(0.5, 0.3)],
    }),
  );
  play = unwrap(
    addAction(play, {
      id: 'm',
      type: 'move',
      playerId: 'g',
      step: 1,
      path: [P(0.2, 0.8), P(0.3, 0.5)],
    }),
  );
  return play;
}
const screenOf = (play: Play) => play.actions.find((a) => a.id === 's') as ScreenAction;

/** Direction de la barre affichée, en degrés (0 = horizontale), ramenée dans (-90, 90]. */
function barDirection(play: Play): number {
  const bar = actionShape(play, screenOf(play), play.court.type)!.bar!;
  return normalizeBarAngle((Math.atan2(bar[1].y - bar[0].y, bar[1].x - bar[0].x) * 180) / Math.PI);
}

describe("Règle 41 : orientation de la barre d'écran", () => {
  it('sans réglage, la barre est perpendiculaire à la fin de la courbe', () => {
    expect(screenOf(system()).barAngle).toBeUndefined();
    expect(barDirection(system())).toBe(0);
  });

  it("l'angle tourne la barre autour de son centre, dans le sens des aiguilles d'une montre", () => {
    const play = unwrap(setScreenBarAngle(system(), 's', 30));
    expect(screenOf(play).barAngle).toBe(30);
    expect(barDirection(play)).toBe(30);
    const centre = (p: Play) => {
      const bar = actionShape(p, screenOf(p), p.court.type)!.bar!;
      return [(bar[0].x + bar[1].x) / 2, (bar[0].y + bar[1].y) / 2].map((n) => n.toFixed(6));
    };
    expect(centre(play)).toEqual(centre(system()));
  });

  it('une barre est symétrique : l’angle est ramené entre -89 et 90, 0 efface le réglage', () => {
    expect([120, -90, 180, 270, -185, 89.6].map(normalizeBarAngle)).toEqual([
      -60, 90, 0, 90, -5, 90,
    ]);
    const turned = unwrap(setScreenBarAngle(system(), 's', 45));
    expect('barAngle' in screenOf(unwrap(setScreenBarAngle(turned, 's', 180)))).toBe(false);
  });

  it('ne concerne qu’un écran et refuse une valeur qui n’est pas un nombre', () => {
    expect(setScreenBarAngle(system(), 'm', 30)).toEqual({ ok: false, error: 'UNKNOWN_ACTION' });
    expect(setScreenBarAngle(system(), 's', Number.NaN)).toEqual({
      ok: false,
      error: 'INVALID_ANGLE',
    });
  });

  it('reste le même par rapport à la courbe en terrain complet', () => {
    const turned = unwrap(setScreenBarAngle(system(), 's', 30));
    const full = setCourtType(turned, 'full');
    expect(screenOf(full).barAngle).toBe(30);
    // Le terrain complet est un quart de tour du demi-terrain : la barre tourne avec lui.
    expect(barDirection(full)).toBe(normalizeBarAngle(barDirection(turned) + 90));
  });

  it('voyage dans le JSON, compte comme une modification, et les anciens systèmes restent valides', () => {
    const turned = unwrap(setScreenBarAngle(system(), 's', -20));
    expect(fromJSON(toJSON(turned))).toEqual({ ok: true, value: turned });
    expect(contentKey(turned)).not.toBe(contentKey(system()));
    expect(fromJSON(toJSON(system()))).toEqual({ ok: true, value: system() });
    const withAngle = (barAngle: unknown) => ({
      ...turned,
      actions: turned.actions.map((a) => (a.id === 's' ? { ...a, barAngle } : a)),
    });
    for (const bad of ['30', 200, -90, null, 1.5]) {
      expect(fromObject(withAngle(bad))).toEqual({ ok: false, error: 'INVALID_PLAY' });
    }
  });

  it('la poignée qu’on tire donne l’angle visé, par pas de 5 degrés', () => {
    const path = [P(5, 8), P(5, 4)];
    // Courbe vers le haut : barre horizontale par défaut.
    expect(barAngleToward(path, P(6, 4))).toBe(0);
    expect(barAngleToward(path, P(6, 5))).toBe(45);
    expect(barAngleToward(path, P(4, 4))).toBe(0);
    expect(barAngleToward(path, P(5, 5))).toBe(90);
    expect(barAngleToward(path, P(6, 4.31))).toBe(15);
  });
});
