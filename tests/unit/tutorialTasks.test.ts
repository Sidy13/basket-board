import { describe, expect, it } from 'vitest';
import {
  DRAW_TARGET_M,
  PLACE_TARGET_M,
  drawStatus,
  placeStatus,
} from '../../src/content/tutorialTasks';
import { addAction, addPlayer, createEmptyPlay } from '../../src/domain/play';
import type { Play, Point, Position, Result } from '../../src/domain/types';

const unwrap = (r: Result<Play>): Play => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
/** Mètres du demi-terrain (15 x 14) -> normalisé. */
const n = (m: Point): Point => ({ x: m.x / 15, y: m.y / 14 });
const base = () => createEmptyPlay('p', '2026-12-06T10:00:00.000Z', 'half');
const withG = (at: Point, team: 'offense' | 'defense' = 'offense', position: Position = 'G') =>
  unwrap(addPlayer(base(), { id: 'g', teamId: team, position, start: n(at) }));
const draw = (play: Play, end: Point, from = play.players[0]!.start) =>
  unwrap(
    addAction(play, {
      id: 'm',
      type: 'move',
      playerId: 'g',
      step: 1,
      path: [from, n({ x: (from.x * 15 + end.x) / 2, y: (from.y * 14 + end.y) / 2 }), n(end)],
    }),
  );

describe('Tutoriel : étape « Placez vos joueurs »', () => {
  it('attend le G de l’attaque', () => {
    expect(placeStatus(base())).toBe('waiting');
    // Un défenseur G ou un autre poste ne comptent pas.
    expect(placeStatus(withG(PLACE_TARGET_M, 'defense'))).toBe('waiting');
    expect(placeStatus(withG(PLACE_TARGET_M, 'offense', 'SG'))).toBe('waiting');
  });

  it('accepte un placement approximatif, refuse un G trop loin', () => {
    expect(placeStatus(withG(PLACE_TARGET_M))).toBe('done');
    expect(placeStatus(withG({ x: 9, y: 10.5 }))).toBe('done'); // ~2 m
    expect(placeStatus(withG({ x: 5.2, y: 8 }))).toBe('done');
    expect(placeStatus(withG({ x: 2, y: 3 }))).toBe('off');
    expect(placeStatus(withG({ x: 14, y: 13 }))).toBe('off');
  });
});

describe('Tutoriel : étape « Dessinez les actions »', () => {
  const placed = withG(PLACE_TARGET_M);

  it('attend un déplacement du G', () => {
    expect(drawStatus(base())).toBe('waiting');
    expect(drawStatus(placed)).toBe('waiting');
  });

  it('accepte un tracé qui arrive dans la zone de la cible, même approximatif', () => {
    expect(drawStatus(draw(placed, DRAW_TARGET_M))).toBe('done');
    expect(drawStatus(draw(placed, { x: 9.5, y: 8.2 }))).toBe('done');
    expect(drawStatus(draw(placed, { x: 13, y: 5.5 }))).toBe('done');
  });

  it('refuse un tracé trop court ou qui va ailleurs', () => {
    expect(drawStatus(draw(placed, { x: 7.8, y: 9.1 }))).toBe('off');
    expect(drawStatus(draw(placed, { x: 2, y: 4 }))).toBe('off');
    expect(drawStatus(draw(placed, { x: 7.5, y: 13 }))).toBe('off');
  });
});
