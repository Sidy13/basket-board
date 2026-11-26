// Recherche de joueurs par proximité, en mètres (les coordonnées normalisées ne sont pas isotropes).
import { positionAt } from '../domain/positions';
import type { CourtType, Play, Point } from '../domain/types';
import { toMeters } from './coords';
import { dist } from './geometry';

/** Distance maximale entre l'extrémité d'un écran et le joueur ciblé. */
export const SCREEN_TARGET_RADIUS = 1.6;

/**
 * Joueur le plus proche de `at` au début de l'étape `step` (hors `excludeId`), à moins de
 * `maxMeters`. Sert à deviner la cible d'un écran.
 */
export function nearestPlayer(
  play: Play,
  at: Point,
  step: number,
  court: CourtType,
  excludeId: string,
  maxMeters = SCREEN_TARGET_RADIUS,
): string | null {
  const target = toMeters(at, court);
  let best: { id: string; d: number } | null = null;
  for (const p of play.players) {
    if (p.id === excludeId) continue;
    const pos = positionAt(play, p.id, step - 1);
    if (!pos) continue;
    const d = dist(toMeters(pos, court), target);
    if (d <= maxMeters && (!best || d < best.d)) best = { id: p.id, d };
  }
  return best?.id ?? null;
}
